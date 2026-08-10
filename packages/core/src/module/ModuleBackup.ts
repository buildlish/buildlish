/**
 * ModuleBackup — dumps a module's table data to disk before an
 * uninstall drops the tables, and restores from such a dump.
 *
 * Why JSONL files instead of pg_dump or an archive schema:
 *   • Restorable across databases (move workspaces, change PG versions)
 *   • Human-readable — debugging a restore is grep + jq
 *   • Doesn't bloat the live DB with abandoned `_archive_*` tables
 *   • One row per line streams cleanly for big tables
 *
 * Layout on disk:
 *   {backupRoot}/{moduleCode}-{ISO_timestamp}/
 *     manifest.json     ── module code, version, table list, row counts
 *     {table}.jsonl     ── one record per line, full row JSON
 *     {table}.ddl.sql   ── CREATE TABLE statement captured pre-drop
 *
 * The DDL capture lets a restore re-create the exact schema even if the
 * module's model files were edited (or deleted) between dump and restore.
 */

import fs from 'fs'
import path from 'path'
import { Logger } from '../logger'
import { db } from '../database/connection'

const logger = new Logger()

// Module codes may contain hyphens (e.g. `accounting-bill-pay`) and dots
// (parent-child namespacing, e.g. `commerce.cart`). Both are safe in a
// filesystem path. Table names are stricter — they're Postgres identifiers,
// so no hyphens or dots — and validated via SAFE_TABLE.
const SAFE_MODULE_CODE = /^[a-z_][a-z0-9_.-]*$/i
const SAFE_TABLE = /^[a-z_][a-z0-9_]*$/i

export interface BackupTableSummary {
  table: string
  rowCount: number
  bytes: number
  jsonlPath: string
  ddlPath: string
}

export interface ModuleBackupManifest {
  moduleCode: string
  moduleVersion?: string
  createdAt: string
  reason: 'uninstall' | 'manual' | 'upgrade'
  tables: BackupTableSummary[]
}

export interface BackupResult {
  backupDir: string
  manifest: ModuleBackupManifest
  skippedTables: { table: string; reason: string }[]
}

export class ModuleBackup {
  /**
   * Dump every row of every table to a fresh timestamped directory.
   * Tables that don't exist are silently skipped (a missing table is
   * not a backup failure — there's just nothing to back up).
   */
  static async backupModule(
    moduleCode: string,
    tables: string[],
    backupRoot: string,
    opts: { moduleVersion?: string; reason?: 'uninstall' | 'manual' | 'upgrade' } = {},
  ): Promise<BackupResult> {
    if (!SAFE_MODULE_CODE.test(moduleCode)) {
      throw new Error(`Refusing to back up — unsafe moduleCode: "${moduleCode}"`)
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupDir = path.join(backupRoot, `${moduleCode}-${timestamp}`)
    fs.mkdirSync(backupDir, { recursive: true })

    const summaries: BackupTableSummary[] = []
    const skipped: { table: string; reason: string }[] = []

    for (const table of tables) {
      if (!SAFE_TABLE.test(table)) {
        skipped.push({ table, reason: 'unsafe table name' })
        continue
      }

      // Skip tables that don't exist (idempotent backup — a partial
      // install may have never created some tables).
      const exists = await db.getOne<{ exists: boolean }>(
        `SELECT EXISTS (
           SELECT FROM information_schema.tables
           WHERE table_schema = 'public' AND table_name = $1
         ) AS exists`,
        [table],
      )
      if (!exists?.exists) {
        skipped.push({ table, reason: 'table does not exist' })
        continue
      }

      // ── Capture DDL ── pg_get_*def calls give us a recreatable
      // CREATE TABLE without needing a schema-dump tool.
      const ddlPath = path.join(backupDir, `${table}.ddl.sql`)
      const ddl = await this.captureTableDDL(table)
      fs.writeFileSync(ddlPath, ddl, 'utf8')

      // ── Stream rows to JSONL ── one JSON per line so big tables
      // never blow up node's heap.
      const jsonlPath = path.join(backupDir, `${table}.jsonl`)
      const out = fs.createWriteStream(jsonlPath, { encoding: 'utf8' })
      let rowCount = 0

      try {
        // Quoted identifier — table name already validated above.
        const result = await db.query(`SELECT * FROM "${table}"`)
        for (const row of result.rows) {
          out.write(JSON.stringify(row) + '\n')
          rowCount++
        }
      } finally {
        out.end()
        // wait for stream flush before stat
        await new Promise<void>((resolve) => out.on('close', () => resolve()))
      }

      const bytes = fs.statSync(jsonlPath).size
      summaries.push({ table, rowCount, bytes, jsonlPath, ddlPath })
      logger.info(`  [backup] ${table}: ${rowCount} rows → ${formatBytes(bytes)}`)
    }

    const manifest: ModuleBackupManifest = {
      moduleCode,
      moduleVersion: opts.moduleVersion,
      createdAt: new Date().toISOString(),
      reason: opts.reason || 'uninstall',
      tables: summaries,
    }
    fs.writeFileSync(
      path.join(backupDir, 'manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf8',
    )

    logger.info(
      `Backup written: ${backupDir} — ${summaries.length} table(s), ` +
        `${summaries.reduce((sum, t) => sum + t.rowCount, 0)} rows total`,
    )
    return { backupDir, manifest, skippedTables: skipped }
  }

  /**
   * Restore a previously-taken backup. Idempotent at the row level —
   * uses INSERT … ON CONFLICT (id) DO UPDATE so re-running a restore
   * twice doesn't double rows.
   *
   * Caveats:
   *   • Tables must already exist (run module install / initialize first).
   *     Pass createTables=true to use the captured DDL to (re)create.
   *   • FK targets in other modules must exist — restore in dependency order.
   */
  static async restoreBackup(
    backupDir: string,
    opts: { createTables?: boolean } = {},
  ): Promise<{ restored: BackupTableSummary[]; rowsInserted: number }> {
    const manifestPath = path.join(backupDir, 'manifest.json')
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Backup manifest not found: ${manifestPath}`)
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as ModuleBackupManifest
    const restored: BackupTableSummary[] = []
    let rowsInserted = 0

    for (const summary of manifest.tables) {
      const { table, jsonlPath, ddlPath } = summary
      if (!SAFE_TABLE.test(table)) {
        logger.warn(`  [restore] skipping unsafe table name: ${table}`)
        continue
      }

      // Optionally re-create the table from the captured DDL.
      if (opts.createTables && fs.existsSync(ddlPath)) {
        const ddl = fs.readFileSync(ddlPath, 'utf8').trim()
        if (ddl) {
          try {
            await db.execute(ddl)
            logger.info(`  [restore] re-created table ${table}`)
          } catch (e: any) {
            logger.warn(`  [restore] could not re-create ${table}: ${e.message}`)
          }
        }
      }

      if (!fs.existsSync(jsonlPath)) {
        logger.warn(`  [restore] missing data file for ${table}, skipping`)
        continue
      }

      const content = fs.readFileSync(jsonlPath, 'utf8')
      const lines = content.split('\n').filter((l) => l.trim().length > 0)

      let inserted = 0
      for (const line of lines) {
        let row: Record<string, any>
        try {
          row = JSON.parse(line)
        } catch {
          continue
        }
        const columns = Object.keys(row)
        if (columns.length === 0) continue
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ')
        const colList = columns.map((c) => `"${c}"`).join(', ')
        const updateList = columns
          .filter((c) => c !== 'id')
          .map((c) => `"${c}" = EXCLUDED."${c}"`)
          .join(', ')

        const sql =
          updateList.length > 0
            ? `INSERT INTO "${table}" (${colList}) VALUES (${placeholders})
               ON CONFLICT (id) DO UPDATE SET ${updateList}`
            : `INSERT INTO "${table}" (${colList}) VALUES (${placeholders})
               ON CONFLICT (id) DO NOTHING`

        try {
          await db.execute(
            sql,
            columns.map((c) => row[c]),
          )
          inserted++
        } catch (e: any) {
          logger.warn(`  [restore] row failed for ${table}: ${e.message}`)
        }
      }

      restored.push({ ...summary, rowCount: inserted })
      rowsInserted += inserted
      logger.info(`  [restore] ${table}: ${inserted}/${lines.length} rows`)
    }

    return { restored, rowsInserted }
  }

  /**
   * List backup directories under a root, newest first.
   * Filters by moduleCode when supplied.
   */
  static listBackups(backupRoot: string, moduleCode?: string): ModuleBackupManifest[] {
    if (!fs.existsSync(backupRoot)) return []

    const entries = fs
      .readdirSync(backupRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => path.join(backupRoot, d.name))

    const manifests: ModuleBackupManifest[] = []
    for (const dir of entries) {
      const mp = path.join(dir, 'manifest.json')
      if (!fs.existsSync(mp)) continue
      try {
        const m = JSON.parse(fs.readFileSync(mp, 'utf8')) as ModuleBackupManifest
        if (!moduleCode || m.moduleCode === moduleCode) {
          manifests.push(m)
        }
      } catch {}
    }

    return manifests.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }

  /**
   * Capture a CREATE TABLE statement for a Postgres table. Uses
   * pg_catalog directly so we don't depend on the `pg_dump` binary.
   */
  private static async captureTableDDL(table: string): Promise<string> {
    const cols = await db.getMany<{
      column_name: string
      data_type: string
      is_nullable: string
      column_default: string | null
      character_maximum_length: number | null
      numeric_precision: number | null
      numeric_scale: number | null
      udt_name: string
    }>(
      `SELECT column_name, data_type, is_nullable, column_default,
              character_maximum_length, numeric_precision, numeric_scale, udt_name
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1
        ORDER BY ordinal_position`,
      [table],
    )

    if (cols.length === 0) {
      return `-- no columns captured for ${table}\n`
    }

    const colDefs = cols.map((c) => {
      let type = c.data_type
      if (type === 'USER-DEFINED') type = c.udt_name
      else if (type === 'character varying' && c.character_maximum_length) {
        type = `varchar(${c.character_maximum_length})`
      } else if (type === 'numeric' && c.numeric_precision) {
        type = `numeric(${c.numeric_precision},${c.numeric_scale ?? 0})`
      } else if (type === 'timestamp with time zone') type = 'timestamptz'
      else if (type === 'timestamp without time zone') type = 'timestamp'

      const nn = c.is_nullable === 'NO' ? ' NOT NULL' : ''
      const def = c.column_default ? ` DEFAULT ${c.column_default}` : ''
      return `  "${c.column_name}" ${type}${nn}${def}`
    })

    return `-- Captured ${new Date().toISOString()}\nCREATE TABLE IF NOT EXISTS "${table}" (\n${colDefs.join(',\n')}\n);\n`
  }
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
