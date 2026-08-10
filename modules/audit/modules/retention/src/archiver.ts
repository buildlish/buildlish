/**
 * Archiver — uploads audit rows past the warm window to object
 * storage (S3 / MinIO) as gzipped JSONL, then drops them from the
 * `audit_rollups` table.
 *
 * Pipeline:
 *   1. Select archive-eligible rollup rows:
 *        - policy.archive = true for (tenant, entityType)
 *        - rollup.day < (now - warmDays)
 *        - rollup.archivedAt IS NULL
 *   2. Group rows into batches per (tenant, entityType, month) to
 *      produce reasonably-sized files (one per partition):
 *        s3://<bucket>/<prefix>/<tenant>/<entityType>/<YYYY-MM>.jsonl.gz
 *   3. Upload via the core StorageProvider — same interface used
 *      everywhere else in Buildlish; works with S3, MinIO, GCS, or
 *      a local-disk dev backend without code changes.
 *   4. On successful upload, stamp `archivedAt` + `archiveLocation`
 *      on every row in the batch, then delete them.
 *
 * Restore is the inverse — fetch the JSONL file, parse, reinsert as
 * rollup rows with `archivedAt` cleared. Used for legal hold / audit
 * response. Not automated; an admin pulls a specific partition.
 */
import { db, logger, storage } from '@buildlish/core'
import { gzipSync, gunzipSync } from 'zlib'

interface ArchiveCandidate {
  id: string
  tenantId: string | null
  entityType: string
  day: string                  // YYYY-MM-DD
  payload: any                 // full rollup row
}

export interface ArchiveResult {
  scanned: number
  uploaded: number
  filesWritten: number
  bytesWritten: number
  errors: number
  durationMs: number
}

export class AuditArchiver {
  /**
   * Run one archive pass. Bounded by `maxRows` so a first run on a
   * large warehouse doesn't time out. Re-run from cron until the
   * candidate set drains.
   */
  static async runOnce(opts: { maxRows?: number; prefix?: string } = {}): Promise<ArchiveResult> {
    const t0 = Date.now()
    const maxRows = opts.maxRows ?? 5_000
    const prefix = (opts.prefix || process.env.AUDIT_ARCHIVE_PREFIX || 'audit-archive').replace(/\/$/, '')

    // Pull eligible rollups in one shot. The join + NOT NULL on
    // policy.archive picks only (tenant, entityType) pairs that opt
    // in to archive. Date filter uses each policy's warmDays.
    const candidates: ArchiveCandidate[] = (await db.query(
      `SELECT r.id, r."tenantId", r."entityType", r.day, row_to_json(r) AS payload
         FROM audit_rollups r
         JOIN audit_retention_policies p
           ON p.archive = true
          AND p.isactive = true
          AND (p."entityType" = r."entityType" OR p."entityType" IS NULL)
          AND (p."tenantId"   = r."tenantId"   OR p."tenantId"   IS NULL)
        WHERE r."archivedAt" IS NULL
          AND r.day < (NOW() - (p."warmDays" || ' days')::interval)::date
        ORDER BY r."tenantId" NULLS FIRST, r."entityType", r.day
        LIMIT $1`,
      [maxRows],
    ).then((q) => q.rows).catch(() => [])) as any

    if (candidates.length === 0) {
      return { scanned: 0, uploaded: 0, filesWritten: 0, bytesWritten: 0, errors: 0, durationMs: Date.now() - t0 }
    }

    // Bucket by (tenant, entityType, YYYY-MM) — one file per partition
    // keeps each upload bounded (~thousands of rows for chatty days,
    // single-digit MB after gzip).
    const buckets = new Map<string, ArchiveCandidate[]>()
    for (const c of candidates) {
      const yyyymm = String(c.day).slice(0, 7)            // "2026-06-17" → "2026-06"
      const k = `${c.tenantId ?? '_global'}::${c.entityType}::${yyyymm}`
      let list = buckets.get(k)
      if (!list) { list = []; buckets.set(k, list) }
      list.push(c)
    }

    let uploaded = 0, filesWritten = 0, bytesWritten = 0, errors = 0

    for (const [k, rows] of buckets) {
      const [tenant, entityType, yyyymm] = k.split('::')
      // JSONL — one line per row. Stable ordering by day asc inside
      // the partition so a restore reproduces the original sequence.
      rows.sort((a, b) => a.day.localeCompare(b.day))
      const body = rows.map((r) => JSON.stringify(r.payload)).join('\n') + '\n'
      const gz = gzipSync(Buffer.from(body, 'utf8'))
      const path = `${prefix}/${tenant}/${entityType}/${yyyymm}.jsonl.gz`

      try {
        await storage.upload(gz, path, { mimetype: 'application/gzip' })
        filesWritten++
        bytesWritten += gz.length
        // Stamp + delete in a single round-trip per batch.
        const ids = rows.map((r) => r.id)
        await db.execute(
          `UPDATE audit_rollups
              SET "archivedAt" = NOW(), "archiveLocation" = $1
            WHERE id = ANY($2::uuid[])`,
          [path, ids],
        )
        await db.execute(`DELETE FROM audit_rollups WHERE id = ANY($1::uuid[])`, [ids])
        uploaded += rows.length
      } catch (err: any) {
        errors++
        logger.warn(`[audit.archive] upload failed for ${path}: ${err?.message}`)
      }
    }

    const durationMs = Date.now() - t0
    logger.info(
      `[audit.archive] scanned=${candidates.length} uploaded=${uploaded} ` +
      `files=${filesWritten} bytes=${bytesWritten} errors=${errors} (${durationMs}ms)`,
    )
    return { scanned: candidates.length, uploaded, filesWritten, bytesWritten, errors, durationMs }
  }

  /**
   * Restore one archive partition: fetch + ungzip + re-insert rollups
   * with `archivedAt` cleared. The original `id` is preserved so any
   * external reference still resolves. Idempotent on (id) collision.
   */
  static async restore(archiveLocation: string): Promise<{ restored: number }> {
    const buf = await storage.download(archiveLocation)
    const text = gunzipSync(buf).toString('utf8')
    const lines = text.split('\n').filter(Boolean)
    let restored = 0
    for (const line of lines) {
      try {
        const row = JSON.parse(line)
        await db.execute(
          `INSERT INTO audit_rollups (
              id, "tenantId", "entityType", "entityId", day,
              "actionCounts", "totalCount",
              "distinctUserIds", "firstActorUserId", "lastActorUserId", "firstAt", "lastAt",
              "affectedFields", samples,
              created_at, updated_at,
              "archivedAt", "archiveLocation"
           )
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9,$10,$11,$12,$13::jsonb,$14::jsonb,NOW(),NOW(),NULL,NULL)
           ON CONFLICT (id) DO NOTHING`,
          [
            row.id, row.tenantId, row.entityType, row.entityId, row.day,
            JSON.stringify(row.actionCounts || {}), row.totalCount,
            JSON.stringify(row.distinctUserIds || []),
            row.firstActorUserId, row.lastActorUserId, row.firstAt, row.lastAt,
            JSON.stringify(row.affectedFields || []),
            JSON.stringify(row.samples || []),
          ],
        )
        restored++
      } catch (err: any) {
        logger.warn(`[audit.archive] restore row failed: ${err?.message}`)
      }
    }
    return { restored }
  }
}
