/**
 * ModuleMigrationRunner — runs per-module schema migrations and records
 * what's been applied in the `module_migrations` table.
 *
 * Layout on disk:
 *   modules/{code}/migrations/001-add-status.sql
 *   modules/{code}/migrations/002-backfill-defaults.sql
 *   modules/{code}/migrations/003-rename-foo.ts   (exports `up(db)` async fn)
 *
 * Files are discovered alphabetically — naming with a numeric prefix
 * (`001-`, `002-`, ...) is the convention. The runner skips anything
 * already in `module_migrations` with `status='applied'`, so re-running
 * an install/upgrade is idempotent.
 *
 * Drift detection: each applied row stores a SHA-256 of the file content.
 * If a developer edits an already-applied migration, the runner refuses
 * to proceed and asks them to author a new migration instead — silent
 * mutation of history is how production diverges from dev.
 *
 * SQL files are executed verbatim via `db.execute`. TS files must export
 * an `up(db)` async function. Both run inside a transaction so a failure
 * mid-script doesn't leave the schema half-changed.
 */

import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { Logger } from '../logger'
import { db } from '../database/connection'
import { ModelRegistry } from '../model/registry'

const logger = new Logger()

export interface MigrationFile {
  name: string
  fullPath: string
  kind: 'sql' | 'ts'
  checksum: string
  content: string
}

export interface MigrationResult {
  moduleCode: string
  applied: string[]
  skipped: string[]
  failed: Array<{ name: string; error: string }>
}

export class ModuleMigrationRunner {
  /**
   * Discover migration files for a module. Sorted alphabetically — the
   * numeric-prefix convention (`001-`, `002-`) gives a stable order.
   */
  static discover(modulePath: string): MigrationFile[] {
    const dir = path.join(modulePath, 'migrations')
    if (!fs.existsSync(dir)) return []

    const out: MigrationFile[] = []
    const entries = fs.readdirSync(dir).sort()
    for (const entry of entries) {
      const full = path.join(dir, entry)
      if (!fs.statSync(full).isFile()) continue
      const ext = path.extname(entry).toLowerCase()
      if (ext !== '.sql' && ext !== '.ts' && ext !== '.js') continue
      const content = fs.readFileSync(full, 'utf-8')
      const checksum = crypto.createHash('sha256').update(content).digest('hex')
      out.push({
        name: entry,
        fullPath: full,
        kind: ext === '.sql' ? 'sql' : 'ts',
        checksum,
        content,
      })
    }
    return out
  }

  /**
   * Run any pending migrations for a module. Idempotent — already-applied
   * migrations are skipped. Returns the names of applied/skipped/failed
   * files so the caller can report meaningfully to the user.
   */
  static async run(
    moduleCode: string,
    modulePath: string,
    moduleVersion?: string,
  ): Promise<MigrationResult> {
    const result: MigrationResult = { moduleCode, applied: [], skipped: [], failed: [] }
    const ModuleMigration = ModelRegistry.getAllModels().get('module_migrations')
    if (!ModuleMigration) {
      // Migration table not registered yet (probably during first boot
      // of the base module itself). Skipping is safe — there are no
      // migrations to track for the table that hasn't been created.
      return result
    }

    const files = this.discover(modulePath)
    if (files.length === 0) return result

    const existing: any[] = await ModuleMigration.findAll({ where: { module: moduleCode }, limit: 1000 })
    const existingByName = new Map<string, any>()
    for (const row of existing) existingByName.set(row.name, row)

    for (const file of files) {
      const prior = existingByName.get(file.name)

      // Drift detection — applied row's checksum must match the file on
      // disk. Mismatch means the file was edited after it was applied,
      // which is never safe in production. Refuse to proceed.
      if (prior && prior.status === 'applied') {
        if (prior.checksum && prior.checksum !== file.checksum) {
          const msg = `Migration ${file.name} was modified after it was applied (checksum drift). Author a new migration file instead of editing history.`
          logger.error(`  ${moduleCode}: ${msg}`)
          result.failed.push({ name: file.name, error: msg })
          continue
        }
        result.skipped.push(file.name)
        continue
      }

      // Already-tracked but failed migration: retry it. Insert behaviour
      // below uses upsert semantics via the unique (module, name) index.
      const start = Date.now()
      try {
        // Record as 'pending' before execution — gives observability
        // even if the process crashes mid-migration.
        const pendingRow = await this.upsertRow(ModuleMigration, prior?.id, {
          module: moduleCode,
          name: file.name,
          version: moduleVersion || '',
          checksum: file.checksum,
          kind: file.kind,
          status: 'pending',
          error: null,
        })

        await db.execute('BEGIN')
        try {
          if (file.kind === 'sql') {
            await db.execute(file.content)
          } else {
            // Cache-bust the dynamic import so edits during dev pick up.
            const mod = await import(/* @vite-ignore */ `${file.fullPath}?t=${Date.now()}`)
            const up = mod.up || mod.default?.up
            if (typeof up !== 'function') {
              throw new Error(`${file.name} must export an async \`up(db)\` function`)
            }
            await up(db)
          }
          await db.execute('COMMIT')
        } catch (e) {
          await db.execute('ROLLBACK')
          throw e
        }

        await ModuleMigration.update(pendingRow.id || pendingRow, {
          status: 'applied',
          appliedAt: new Date(),
          durationMs: Date.now() - start,
          error: null,
        })
        result.applied.push(file.name)
        logger.info(`  ${moduleCode}: applied ${file.name} (${Date.now() - start}ms)`)
      } catch (e: any) {
        const msg = e?.message || String(e)
        try {
          await this.upsertRow(ModuleMigration, prior?.id, {
            module: moduleCode,
            name: file.name,
            version: moduleVersion || '',
            checksum: file.checksum,
            kind: file.kind,
            status: 'failed',
            error: msg,
            durationMs: Date.now() - start,
          })
        } catch {}
        result.failed.push({ name: file.name, error: msg })
        logger.error(`  ${moduleCode}: FAILED ${file.name} — ${msg}`)
        // Stop on first failure — migrations are ordered, applying later
        // ones over a broken earlier one corrupts the schema worse.
        break
      }
    }

    return result
  }

  private static async upsertRow(Model: any, existingId: string | undefined, data: any): Promise<any> {
    if (existingId) {
      await Model.update(existingId, data)
      return { id: existingId }
    }
    return await Model.create(data)
  }
}
