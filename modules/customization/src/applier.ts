/**
 * CustomizationApplier — fans every active pack's operations out to
 * the right registry. Called once at module boot AND on every
 * pack.apply / pack.deactivate API call so changes go live without
 * a server restart.
 *
 * Design choices:
 *
 *  • The applier is the ONLY writer to `customizationRegistry`. The
 *    registry exposes no `add` method that consumers can call
 *    directly — all mutations flow through `apply()` so the apply
 *    order matches the pack's `priority`.
 *
 *  • Model/view/menu DB rows are written via the same `seedFromManifest`
 *    primitive the module loader uses for first-party modules.
 *    That means an extension view added by a pack is indistinguishable
 *    from one shipped by a module — the ViewMerger already knows how
 *    to compose them. No special-case code path = no drift between
 *    "code customization" and "user customization".
 *
 *  • model.field_add ONLY registers the field with the model class
 *    (via the existing ModelExtension primitive). It does NOT alter
 *    the underlying DDL — that's a deliberate guardrail. Pack rows
 *    might come and go; columns are forever. A separate explicit
 *    `customization.migrate` action runs the DDL when an admin
 *    confirms they want to persist the schema change.
 */
import { ModelRegistry, logger } from '@buildlish/core'
import type {
  CustomizationOp,
  ComponentOp,
  ModelOp,
  ViewOp,
  MenuOp,
  LabelOp,
  OpApplyResult,
} from './types.js'
import { customizationRegistry } from './registry.js'

interface Pack {
  id: string
  code?: string
  scopeTenantId?: string | null
  priority?: number
  operations: CustomizationOp[]
}

const M = (name: string) => ModelRegistry.getAllModels().get(name)

/**
 * Apply a single pack. Returns per-op results so the API can surface
 * partial-success cases (some ops fail without taking the whole pack
 * down — e.g. a view.extend pointing at a view that's since been
 * removed should warn but not block label overrides in the same pack).
 */
export async function applyPack(pack: Pack): Promise<OpApplyResult[]> {
  const tenantId = pack.scopeTenantId ?? null
  const results: OpApplyResult[] = []

  for (const op of pack.operations) {
    try {
      switch (op.target) {
        case 'component':
          // Component ops are consumed by the FRONTEND ComponentRegistry
          // (modules/web/core/customization). They're persisted in the
          // pack row and shipped to the client at app boot — no
          // server-side apply needed beyond that. Acknowledge here so
          // they show up in the results array for telemetry.
          results.push({ op, ok: true, detail: 'component-op shipped to client registry' })
          break

        case 'model':
          results.push(await applyModelOp(op))
          break

        case 'view':
          results.push(await applyViewOp(op, pack))
          break

        case 'menu':
          results.push(await applyMenuOp(op, tenantId))
          break

        case 'label':
          results.push(applyLabelOp(op, tenantId))
          break

        default: {
          const _exhaustive: never = op
          results.push({ op: _exhaustive, ok: false, error: 'unknown op.target' })
        }
      }
    } catch (err: any) {
      results.push({ op, ok: false, error: err?.message || String(err) })
    }
  }

  return results
}

/**
 * Re-apply every active pack from the DB. Called at module boot and
 * after any pack mutation. Clears the in-memory registry first so
 * stale overrides from removed packs don't linger.
 */
export async function reapplyAllActivePacks(): Promise<{ packs: number; applied: number; failed: number }> {
  const Manifest = M('customization_manifests')
  if (!Manifest) {
    logger.warn('[customization] customization_manifests model not registered — skipping apply')
    return { packs: 0, applied: 0, failed: 0 }
  }

  customizationRegistry.reset()

  // Order by priority asc so higher-priority overrides win on conflict
  // (later setLabel/relabelMenu overwrites earlier in the same key).
  const packs: any[] = await Manifest.findAll({
    where: { active: true },
    orderBy: { priority: 'asc' },
  }).catch((e: any) => {
    logger.warn('[customization] failed to load packs', { error: e?.message })
    return []
  })

  let applied = 0
  let failed = 0
  for (const p of packs) {
    const ops: CustomizationOp[] = Array.isArray(p.operations) ? p.operations : []
    if (ops.length === 0) continue
    const r = await applyPack({
      id: p.id,
      code: p.code,
      scopeTenantId: p.scopeTenantId,
      priority: p.priority,
      operations: ops,
    })
    applied += r.filter((x) => x.ok).length
    failed += r.filter((x) => !x.ok).length
  }
  logger.info(`[customization] reapplied ${packs.length} pack(s) — ${applied} op(s) ok, ${failed} failed`)
  return { packs: packs.length, applied, failed }
}

// ── op dispatchers ───────────────────────────────────────────────

async function applyModelOp(op: ModelOp): Promise<OpApplyResult> {
  const ModelClass = M(op.model)
  if (!ModelClass) return { op, ok: false, error: `model ${op.model} not registered` }

  switch (op.op) {
    case 'field_add':
      // Use the existing ModelExtension pipeline so the field shows up
      // in schema introspection, /schema endpoints, and view enrichment.
      // DDL is intentionally NOT triggered (see file header).
      ModelRegistry.extend(op.model, {
        module: 'customization',
        fields: { [op.field]: op.definition },
      })
      return { op, ok: true, detail: `field ${op.field} registered (schema-only; run customization.migrate to ALTER)` }

    case 'field_modify': {
      const schema = (ModelClass as any).schema || {}
      const current = schema[op.field]
      if (!current) return { op, ok: false, error: `field ${op.field} not in schema` }
      ModelRegistry.extend(op.model, {
        module: 'customization',
        fields: { [op.field]: { ...current, ...op.changes } },
      })
      return { op, ok: true }
    }

    case 'field_remove':
      // Soft-remove: mark in-schema but flag invisible. True drop
      // would require DDL + dependent-row cleanup — out of scope for
      // the runtime applier.
      ModelRegistry.extend(op.model, {
        module: 'customization',
        fields: { [op.field]: { hidden: true } },
      })
      return { op, ok: true, detail: 'field hidden, column preserved' }

    case 'hook_add':
      // Storing arbitrary JS source from a pack and eval-ing it is a
      // sandbox escape waiting to happen. Refuse politely; future work
      // pipes this through a signed-bundle install path instead.
      return { op, ok: false, error: 'hook_add disabled — requires signed-pack distribution' }
  }
}

async function applyViewOp(op: ViewOp, pack: Pack): Promise<OpApplyResult> {
  const ViewModel = M('views')
  if (!ViewModel) return { op, ok: false, error: 'views model not registered' }

  switch (op.op) {
    case 'extend': {
      // Materialise a view row in extension mode so the existing
      // ViewMerger composes it into the parent at cache-warm time.
      const id = `pack:${pack.code || pack.id}:${op.view}`
      const definition = { ...op.patch, model: undefined } // model comes from parent
      const row = {
        id,
        name: `Pack overlay: ${pack.code || pack.id}`,
        type: undefined,                    // inherited from parent
        model: undefined,                   // inherited from parent
        inherit_id: op.view,
        mode: 'extension',
        is_active: true,
        sequence: pack.priority ?? 100,
        definition,
        module: 'customization',
      }
      const existing: any[] = await ViewModel.findAll({ where: { id }, limit: 1 }).catch(() => [])
      if (existing.length > 0) await ViewModel.update(existing[0].id, row)
      else await ViewModel.create(row)
      return { op, ok: true }
    }

    case 'replace': {
      const id = `pack:${pack.code || pack.id}:${op.view}:replace`
      const row = {
        id,
        name: `Pack replacement: ${pack.code || pack.id}`,
        type: (op.definition as any).type,
        model: (op.definition as any).model,
        inherit_id: op.view,
        mode: 'extension',
        is_active: true,
        sequence: (pack.priority ?? 100) + 1_000_000, // wins over plain extends
        definition: op.definition,
        module: 'customization',
      }
      const existing: any[] = await ViewModel.findAll({ where: { id }, limit: 1 }).catch(() => [])
      if (existing.length > 0) await ViewModel.update(existing[0].id, row)
      else await ViewModel.create(row)
      return { op, ok: true }
    }

    case 'hide_field':
      customizationRegistry.hideViewField(pack.scopeTenantId ?? null, op.view, op.field)
      return { op, ok: true }

    case 'add_filter': {
      const id = `pack:${pack.code || pack.id}:${op.view}:filter:${op.filter.id}`
      const row = {
        id,
        name: `Pack filter ${op.filter.id}`,
        inherit_id: op.view,
        mode: 'extension',
        is_active: true,
        sequence: pack.priority ?? 100,
        definition: { filters: [op.filter] },
        module: 'customization',
      }
      const existing: any[] = await ViewModel.findAll({ where: { id }, limit: 1 }).catch(() => [])
      if (existing.length > 0) await ViewModel.update(existing[0].id, row)
      else await ViewModel.create(row)
      return { op, ok: true }
    }
  }
}

async function applyMenuOp(op: MenuOp, tenantId: string | null): Promise<OpApplyResult> {
  switch (op.op) {
    case 'hide':
      customizationRegistry.hideMenu(tenantId, op.code)
      return { op, ok: true }

    case 'relabel':
      customizationRegistry.relabelMenu(tenantId, op.code, op.name)
      return { op, ok: true }

    case 'add':
    case 'reorder': {
      // These mutate persistent menu rows. Defer to a follow-up
      // because they cross into "schema-ish" territory and the
      // pruning logic in seedMenusFromDefinitions could surprise us.
      return { op, ok: false, error: `menu.${op.op} not yet implemented in the applier` }
    }
  }
}

function applyLabelOp(op: LabelOp, tenantId: string | null): OpApplyResult {
  customizationRegistry.setLabel(
    { tenantId, key: op.key, locale: op.locale },
    op.value,
  )
  return { op, ok: true }
}
