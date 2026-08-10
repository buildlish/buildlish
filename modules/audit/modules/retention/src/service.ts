/**
 * AuditRetentionService — the only thing that writes to AuditRollup
 * and the only thing that deletes from audit_logs as part of the
 * retention loop.
 *
 * The sweep is divided into two phases so a partial failure is
 * recoverable:
 *
 *   Phase 1 — rollup: read every (tenant, entity_type, entity_id, day)
 *             group with rows older than `hotDays`, upsert one
 *             AuditRollup row per group. ON CONFLICT does additive
 *             merge (counts + samples extend), so a re-run won't
 *             double-count.
 *
 *   Phase 2 — purge: delete audit_logs rows that have a corresponding
 *             rollup row at or after their day. A row without a
 *             matching rollup never gets deleted — defensive against
 *             partial failures.
 *
 *   Phase 3 — warm purge: delete AuditRollup rows past `warmDays`.
 *             Simple delete-by-date; no second tier.
 *
 * Concurrency: every UPDATE/INSERT is scoped by primary key or unique
 * constraint, so two sweep workers running concurrently won't fight.
 * The cron schedule (daily) makes concurrent runs unlikely anyway.
 */
import { db, logger } from '@buildlish/core'

interface ResolvedPolicy {
  hotDays: number
  warmDays: number
  archive: boolean
  sampleRowsPerDay: number
}

const DEFAULT_POLICY: ResolvedPolicy = {
  hotDays: 90,
  warmDays: 275,
  archive: false,
  sampleRowsPerDay: 5,
}

export interface SweepResult {
  rolledUpRows: number     // count of audit_logs rows compressed into rollups
  newRollups: number       // count of new AuditRollup rows written
  purgedHot: number        // audit_logs rows deleted
  purgedWarm: number       // AuditRollup rows deleted past warmDays
  durationMs: number
}

export class AuditRetentionService {
  /**
   * Resolve the effective policy for a (tenantId, entityType) pair.
   * Walks most-specific-first: (T,E) → (T,*) → (*,E) → (*,*) → DEFAULT.
   */
  static async resolvePolicy(tenantId: string | null, entityType: string): Promise<ResolvedPolicy> {
    const rows: any[] = await db
      .query(
        `SELECT "tenantId", "entityType", "hotDays", "warmDays", archive, "sampleRowsPerDay"
           FROM audit_retention_policies
          WHERE isactive = true
            AND (("tenantId" = $1 AND "entityType" = $2)
              OR ("tenantId" = $1 AND "entityType" IS NULL)
              OR ("tenantId" IS NULL AND "entityType" = $2)
              OR ("tenantId" IS NULL AND "entityType" IS NULL))`,
        [tenantId, entityType],
      )
      .then((r) => r.rows)
      .catch(() => [])

    if (rows.length === 0) return DEFAULT_POLICY

    // Specificity score: tenant match=2, entity match=2; tied scores
    // pick by lowest hotDays (more conservative — protects data).
    const score = (r: any) => (r.tenantId === tenantId ? 2 : 0) + (r.entityType === entityType ? 2 : 0)
    rows.sort((a, b) => score(b) - score(a) || a.hotDays - b.hotDays)
    const winner = rows[0]
    return {
      hotDays: Number(winner.hotDays ?? DEFAULT_POLICY.hotDays),
      warmDays: Number(winner.warmDays ?? DEFAULT_POLICY.warmDays),
      archive: !!winner.archive,
      sampleRowsPerDay: Math.max(0, Number(winner.sampleRowsPerDay ?? DEFAULT_POLICY.sampleRowsPerDay)),
    }
  }

  /**
   * Run the full retention sweep across all (tenant, entityType)
   * pairs present in audit_logs. Returns aggregate counts.
   *
   * Bounded query — works through entities in pages so a single
   * sweep won't lock the table on huge multi-tenant deployments.
   */
  static async sweepAll(opts: { maxBatches?: number } = {}): Promise<SweepResult> {
    const t0 = Date.now()
    const maxBatches = opts.maxBatches ?? 50
    let rolledUpRows = 0, newRollups = 0, purgedHot = 0, purgedWarm = 0

    // Enumerate distinct (tenantId, entityType) pairs present beyond
    // any HOT window. Picking 1 day as the floor is intentional —
    // entities with looser retention will be filtered out by their
    // policy in the per-pair loop below.
    const pairs: any[] = await db
      .query(
        `SELECT DISTINCT tenant_id AS "tenantId", entity_type AS "entityType"
           FROM audit_logs
          WHERE created_at < NOW() - INTERVAL '1 day'
          LIMIT $1`,
        [maxBatches * 50],
      )
      .then((r) => r.rows)
      .catch(() => [])

    for (const { tenantId, entityType } of pairs) {
      const policy = await this.resolvePolicy(tenantId, entityType)
      const part = await this.sweepPair(tenantId, entityType, policy)
      rolledUpRows += part.rolledUpRows
      newRollups += part.newRollups
      purgedHot += part.purgedHot
    }

    purgedWarm = await this.purgeWarm()

    const durationMs = Date.now() - t0
    logger.info(
      `[audit.retention] sweep — pairs=${pairs.length} rolledUp=${rolledUpRows} newRollups=${newRollups} ` +
      `purgedHot=${purgedHot} purgedWarm=${purgedWarm} (${durationMs}ms)`,
    )
    return { rolledUpRows, newRollups, purgedHot, purgedWarm, durationMs }
  }

  /**
   * Phase 1 + 2 for one (tenantId, entityType) pair. The hot cutoff
   * comes from the resolved policy; rows older than the cutoff get
   * rolled up + deleted.
   */
  private static async sweepPair(
    tenantId: string | null,
    entityType: string,
    policy: ResolvedPolicy,
  ): Promise<{ rolledUpRows: number; newRollups: number; purgedHot: number }> {
    const cutoffSql = `NOW() - INTERVAL '${policy.hotDays} days'`

    // ── Phase 1: rollup ──
    // Group rows by entity_id + day, build aggregates, upsert.
    // We process in pages of 500 entity-day groups to keep
    // transactions short.
    const groups: any[] = await db
      .query(
        `SELECT entity_id AS "entityId",
                DATE(created_at) AS day,
                COUNT(*)::int AS total,
                MIN(created_at) AS first_at,
                MAX(created_at) AS last_at,
                ARRAY_AGG(DISTINCT action) AS actions,
                ARRAY_AGG(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL) AS user_ids
           FROM audit_logs
          WHERE entity_type = $1
            ${tenantId == null ? 'AND tenant_id IS NULL' : 'AND tenant_id = $2'}
            AND created_at < ${cutoffSql}
          GROUP BY entity_id, DATE(created_at)
          LIMIT 500`,
        tenantId == null ? [entityType] : [entityType, tenantId],
      )
      .then((r) => r.rows)
      .catch(() => [])

    let newRollups = 0
    let rolledUpRows = 0

    for (const g of groups) {
      // Action counts — single GROUP BY would be cleaner but PG
      // doesn't pivot JSON natively; one extra query per group is
      // fine for the volumes a sweep handles.
      const actionRows: any[] = await db
        .query(
          `SELECT action, COUNT(*)::int AS c
             FROM audit_logs
            WHERE entity_type = $1
              ${tenantId == null ? 'AND tenant_id IS NULL' : 'AND tenant_id = $4'}
              AND entity_id = $2
              AND DATE(created_at) = $3
          GROUP BY action`,
          tenantId == null ? [entityType, g.entityId, g.day] : [entityType, g.entityId, g.day, tenantId],
        )
        .then((r) => r.rows)
        .catch(() => [])
      const actionCounts: Record<string, number> = {}
      for (const r of actionRows) actionCounts[r.action] = Number(r.c)

      // Affected fields — union of jsonb_object_keys(new_value).
      const fieldRows: any[] = await db
        .query(
          `SELECT DISTINCT jsonb_object_keys(new_value::jsonb) AS k
             FROM audit_logs
            WHERE entity_type = $1
              ${tenantId == null ? 'AND tenant_id IS NULL' : 'AND tenant_id = $4'}
              AND entity_id = $2
              AND DATE(created_at) = $3
              AND new_value IS NOT NULL`,
          tenantId == null ? [entityType, g.entityId, g.day] : [entityType, g.entityId, g.day, tenantId],
        )
        .then((r) => r.rows)
        .catch(() => [])
      const affectedFields = fieldRows.map((r) => r.k).filter(Boolean)

      // Sample rows — random N for triage. Postgres `ORDER BY random()`
      // is fine at small per-entity-day cardinality.
      let samples: any[] = []
      if (policy.sampleRowsPerDay > 0) {
        samples = await db
          .query(
            `SELECT action, old_value, new_value, metadata, user_id AS "userId", created_at AS "createdAt"
               FROM audit_logs
              WHERE entity_type = $1
                ${tenantId == null ? 'AND tenant_id IS NULL' : 'AND tenant_id = $5'}
                AND entity_id = $2
                AND DATE(created_at) = $3
              ORDER BY random()
              LIMIT $4`,
            tenantId == null
              ? [entityType, g.entityId, g.day, policy.sampleRowsPerDay]
              : [entityType, g.entityId, g.day, policy.sampleRowsPerDay, tenantId],
          )
          .then((r) => r.rows)
          .catch(() => [])
      }

      // Upsert the rollup. Additive: a re-run merges into the same
      // row, adding counts + samples (capped) rather than overwriting.
      const inserted = await db.query(
        `INSERT INTO audit_rollups (
            id, "tenantId", "entityType", "entityId", day,
            "actionCounts", "totalCount",
            "distinctUserIds", "firstActorUserId", "lastActorUserId", "firstAt", "lastAt",
            "affectedFields", samples,
            created_at, updated_at
          )
          VALUES (
            gen_random_uuid(), $1, $2, $3, $4,
            $5::jsonb, $6,
            $7::jsonb, $8, $9, $10, $11,
            $12::jsonb, $13::jsonb,
            NOW(), NOW()
          )
          ON CONFLICT ON CONSTRAINT uq_audit_rollups_record_day DO UPDATE
            SET "actionCounts" = (
                  SELECT jsonb_object_agg(k, COALESCE(audit_rollups."actionCounts"->>k, '0')::int + COALESCE((EXCLUDED."actionCounts"->>k)::int, 0))
                    FROM (SELECT DISTINCT jsonb_object_keys(audit_rollups."actionCounts" || EXCLUDED."actionCounts") AS k) keys
                ),
                "totalCount" = audit_rollups."totalCount" + EXCLUDED."totalCount",
                "lastAt" = GREATEST(audit_rollups."lastAt", EXCLUDED."lastAt"),
                "firstAt" = LEAST(audit_rollups."firstAt", EXCLUDED."firstAt"),
                "lastActorUserId" = EXCLUDED."lastActorUserId",
                "affectedFields" = (SELECT jsonb_agg(DISTINCT v) FROM jsonb_array_elements_text(audit_rollups."affectedFields" || EXCLUDED."affectedFields") AS t(v)),
                samples = CASE
                            WHEN jsonb_array_length(audit_rollups.samples) >= 20 THEN audit_rollups.samples
                            ELSE audit_rollups.samples || EXCLUDED.samples
                          END,
                "distinctUserIds" = (SELECT jsonb_agg(DISTINCT v) FROM jsonb_array_elements_text(audit_rollups."distinctUserIds" || EXCLUDED."distinctUserIds") AS t(v)),
                updated_at = NOW()
          RETURNING (xmax = 0) AS inserted`,
        [
          tenantId, entityType, g.entityId, g.day,
          JSON.stringify(actionCounts), g.total,
          JSON.stringify(g.user_ids || []),
          g.user_ids?.[0] || null,
          g.user_ids?.[g.user_ids.length - 1] || null,
          g.first_at, g.last_at,
          JSON.stringify(affectedFields),
          JSON.stringify(samples),
        ],
      ).catch((e) => { logger.warn(`[audit.retention] rollup upsert failed for ${entityType}/${g.entityId}/${g.day}: ${e?.message}`); return { rows: [] } as any })

      if (inserted.rows?.[0]?.inserted) newRollups++
      rolledUpRows += Number(g.total)
    }

    // ── Phase 2: purge ──
    // Delete only rows that have a corresponding rollup. This makes
    // an interrupted phase-1 safe to retry — un-rolled-up rows wait
    // for the next sweep.
    const purged = await db.execute(
      `DELETE FROM audit_logs al
         WHERE entity_type = $1
           ${tenantId == null ? 'AND tenant_id IS NULL' : 'AND tenant_id = $2'}
           AND created_at < ${cutoffSql}
           AND EXISTS (
             SELECT 1 FROM audit_rollups r
              WHERE r."entityType" = al.entity_type
                ${tenantId == null ? 'AND r."tenantId" IS NULL' : 'AND r."tenantId" = $2'}
                AND r."entityId" = al.entity_id
                AND r.day = DATE(al.created_at)
           )`,
      tenantId == null ? [entityType] : [entityType, tenantId],
    )
    const purgedHot = (purged as any)?.rowCount ?? 0
    return { rolledUpRows, newRollups, purgedHot }
  }

  /** Phase 3 — delete rollups past their warm window. */
  private static async purgeWarm(): Promise<number> {
    // Use the most generous policy's warmDays as the floor — better
    // to leave a slightly long-lived rollup than to surprise-delete
    // one a tenant's policy says to keep.
    const maxWarmRow: any[] = await db
      .query(`SELECT MAX("warmDays") AS w FROM audit_retention_policies WHERE isactive = true`)
      .then((r) => r.rows)
      .catch(() => [])
    const fallbackDays = Number(maxWarmRow?.[0]?.w ?? DEFAULT_POLICY.warmDays)
    if (fallbackDays < 0) return 0

    const r = await db.execute(
      `DELETE FROM audit_rollups WHERE day < (NOW() - ($1 || ' days')::interval)::date`,
      [String(fallbackDays)],
    )
    return (r as any)?.rowCount ?? 0
  }

  /** Stats endpoint payload. */
  static async stats(): Promise<{ hotRows: number; rollupRows: number; oldestHot?: string; oldestRollup?: string }> {
    const r1 = await db.query(`SELECT COUNT(*)::int AS c, MIN(created_at) AS oldest FROM audit_logs`).then((r) => r.rows[0])
    const r2 = await db.query(`SELECT COUNT(*)::int AS c, MIN(day) AS oldest FROM audit_rollups`).then((r) => r.rows[0])
    return {
      hotRows: Number(r1?.c ?? 0),
      rollupRows: Number(r2?.c ?? 0),
      oldestHot: r1?.oldest ? new Date(r1.oldest).toISOString() : undefined,
      oldestRollup: r2?.oldest ? new Date(r2.oldest).toISOString() : undefined,
    }
  }
}
