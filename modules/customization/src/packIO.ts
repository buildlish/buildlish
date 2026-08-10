/**
 * Pack IO — file → DB and DB → file round-trip.
 *
 * The pack file is the source of truth (Git-tracked); the DB row is
 * a runtime cache + Studio editing surface. importPack writes a file
 * into the DB, exportPack pulls a row back out as a file payload.
 *
 * Drift detection diffs the two: if the DB row's `operations` no
 * longer match the on-disk pack at `sourceFile`, an admin made a
 * Studio edit that hasn't been committed yet. The reconciler can
 * either:
 *   • promote DB → file (export and commit)
 *   • discard DB and reapply file (reset)
 *
 * Format is JSON (not YAML) because we don't want to ship a YAML
 * parser to the gateway just for this. Authors who prefer YAML can
 * convert at the edge — JSON ↔ YAML is lossless for this schema.
 */
import { ModelRegistry, logger } from '@buildlish/core'
import type { CustomizationPackFile, CustomizationOp } from './types.js'
import { reapplyAllActivePacks } from './applier.js'

const M = (name: string) => ModelRegistry.getAllModels().get(name)

export interface ImportOptions {
  /** Where the file came from on disk — recorded for drift detection. */
  sourceFile?: string
  /** Force activation after import, even if the existing row was deactivated. */
  activate?: boolean
  /** Override pack scope at install time (tenant/company/etc.). */
  scope?: CustomizationPackFile['scope']
  /** Re-run the applier after upsert so changes are live without restart. */
  reapply?: boolean
}

export interface ImportResult {
  packId: string
  code: string
  created: boolean
  applied?: { packs: number; applied: number; failed: number }
}

/**
 * Upsert a pack from its JSON payload. Matched by (code, scopeTenantId)
 * so the same pack file can land in multiple tenants without colliding.
 */
export async function importPack(file: CustomizationPackFile, opts: ImportOptions = {}): Promise<ImportResult> {
  validatePackFile(file)
  const Manifest = M('customization_manifests')
  if (!Manifest) throw new Error('customization_manifests model not registered')

  const tenantId = opts.scope?.tenantId ?? file.scope?.tenantId ?? null

  // Match on (code, tenantId) — null tenantId means the pack is
  // global. Re-importing the same code refreshes the row.
  const existing: any[] = await Manifest.findAll({
    where: { code: file.code, scopeTenantId: tenantId },
    limit: 1,
  }).catch(() => [])

  const row = {
    name: file.name,
    description: file.description ?? null,
    code: file.code,
    packVersion: file.version,
    schemaVersion: file.schemaVersion,
    sourceFile: opts.sourceFile ?? null,
    priority: file.priority ?? 100,
    active: opts.activate ?? existing[0]?.active ?? true,
    scopeTenantId:   tenantId,
    scopeCompanyId:  opts.scope?.companyId  ?? file.scope?.companyId  ?? null,
    scopeUserId:     opts.scope?.userId     ?? file.scope?.userId     ?? null,
    scopeRoleId:     opts.scope?.roleId     ?? file.scope?.roleId     ?? null,
    scopeModuleCode: opts.scope?.moduleCode ?? file.scope?.moduleCode ?? null,
    operations: file.operations,
    tags: file.tags ?? null,
    source: 'imported' as const,
  }

  let packId: string
  let created = false
  if (existing.length > 0) {
    await Manifest.update(existing[0].id, row)
    packId = existing[0].id
  } else {
    const inserted: any = await Manifest.create(row)
    packId = inserted?.id ?? inserted
    created = true
  }

  const result: ImportResult = { packId, code: file.code, created }
  if (opts.reapply !== false) {
    result.applied = await reapplyAllActivePacks()
  }
  logger.info(`[customization] imported pack ${file.code} (${created ? 'created' : 'updated'})`)
  return result
}

/**
 * Serialise a DB row back into the file format. Used by Studio's
 * "Export to file" button and by the drift reconciler.
 */
export async function exportPack(packId: string): Promise<CustomizationPackFile> {
  const Manifest = M('customization_manifests')
  if (!Manifest) throw new Error('customization_manifests model not registered')
  const row: any = await Manifest.findById(packId)
  if (!row) throw new Error(`pack ${packId} not found`)

  const file: CustomizationPackFile = {
    code: row.code || `auto-${packId.slice(0, 8)}`,
    name: row.name,
    description: row.description ?? undefined,
    version: row.packVersion || '1.0.0',
    schemaVersion: row.schemaVersion || 2,
    priority: row.priority,
    scope: pruneEmpty({
      tenantId: row.scopeTenantId,
      companyId: row.scopeCompanyId,
      moduleCode: row.scopeModuleCode,
      roleId: row.scopeRoleId,
      userId: row.scopeUserId,
    }),
    tags: row.tags ?? undefined,
    operations: Array.isArray(row.operations) ? row.operations : [],
  }
  return file
}

/**
 * Diff a DB row against the file it claims to have come from
 * (`row.sourceFile`). Returns null if there's no source file or the
 * row matches; returns a structured diff if drift is detected.
 *
 * Caller decides what to do — Studio shows a banner; CLI can fail
 * a pre-deploy check; the reconciler can offer one-click resolve.
 */
export function diffPacks(dbOps: CustomizationOp[], fileOps: CustomizationOp[]): null | { onlyInDb: CustomizationOp[]; onlyInFile: CustomizationOp[]; changed: number } {
  const fp = (o: CustomizationOp) => JSON.stringify(o)
  const dbSet = new Set(dbOps.map(fp))
  const fileSet = new Set(fileOps.map(fp))
  const onlyInDb = dbOps.filter((o) => !fileSet.has(fp(o)))
  const onlyInFile = fileOps.filter((o) => !dbSet.has(fp(o)))
  if (onlyInDb.length === 0 && onlyInFile.length === 0) return null
  return { onlyInDb, onlyInFile, changed: Math.min(onlyInDb.length, onlyInFile.length) }
}

// ── helpers ──

function validatePackFile(file: any): asserts file is CustomizationPackFile {
  if (!file || typeof file !== 'object') throw new Error('pack must be an object')
  if (!file.code)          throw new Error('pack.code required')
  if (!file.name)          throw new Error('pack.name required')
  if (!file.version)       throw new Error('pack.version required')
  if (!file.schemaVersion) throw new Error('pack.schemaVersion required')
  if (!Array.isArray(file.operations)) throw new Error('pack.operations must be an array')
  for (const op of file.operations) {
    if (!op?.target || !op?.op) throw new Error(`every op needs {target, op}: ${JSON.stringify(op)}`)
  }
}

function pruneEmpty<T extends Record<string, any>>(obj: T): T | undefined {
  const filtered = Object.fromEntries(Object.entries(obj).filter(([, v]) => v != null)) as T
  return Object.keys(filtered).length > 0 ? filtered : undefined
}
