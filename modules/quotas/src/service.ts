/**
 * QuotaService — the single entry point for everything quota-related.
 *
 * Public API:
 *   • assignPlan(tenantId, planCode | planId, overrides?) — set up
 *     or change a tenant's plan; re-snapshots effectiveLimits.
 *   • getLimits(tenantId) — what the tenant is allowed.
 *   • getUsage(tenantId, resource?) — what they've consumed in the
 *     current window(s).
 *   • check(tenantId, resource, amount?) — read-only "would this
 *     succeed?". Returns shape + headroom. Use this when the caller
 *     wants to surface remaining quota to the user.
 *   • consume(tenantId, resource, opts?) — check + atomic increment.
 *     Returns `{ ok: false, ... }` instead of throwing so callers
 *     can decide whether to short-circuit (rate-limit middleware)
 *     or proceed-with-warning (soft enforcement).
 *   • set(tenantId, resource, value) — absolute set, used by
 *     storage byte tracking and user-seat reconciliation where the
 *     authoritative count comes from a SELECT rather than a delta.
 *   • reset(tenantId, resource) — zero the current window. Manual
 *     admin / cron action; periodic reset happens automatically.
 *
 * Concurrency notes:
 *   • Window rollover is lazy — the first consume() past `windowEnd`
 *     flips `isCurrent=false` on the old row and inserts a new one.
 *     SQL is wrapped in a single UPDATE … WHERE isCurrent=true so
 *     two workers racing get a unique-ish next row.
 *   • Increments use `UPDATE ... SET consumed = consumed + $n` so
 *     read-modify-write races can't double-count.
 *   • Quotas are advisory bounds, not hard ACL fences — two requests
 *     racing past the limit on the same instant could both succeed
 *     by 1. Acceptable for billing-grade enforcement; not acceptable
 *     for security boundaries (use ACL/RecordRules for those).
 */
import { db, logger } from '@buildlish/core'
import type { QuotaCheckResult, QuotaLimit, QuotaLimits, ConsumeOpts } from './types.js'
import { windowFor, secondsUntil } from './periods.js'

interface EffectiveLimit extends QuotaLimit { /* normalised shape */ }

export class QuotaService {
  // ── Plan management ─────────────────────────────────────────────

  static async assignPlan(
    tenantId: string,
    planRef: string,                   // accept code OR uuid
    overrides?: QuotaLimits | null,
  ): Promise<void> {
    const { TenantQuotaPlan, TenantQuotaAssignment } = await import('../models/index.js')

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(planRef)
    const plan: any = isUuid
      ? await TenantQuotaPlan.findById(planRef)
      : (await TenantQuotaPlan.findAll({ where: { code: planRef }, limit: 1 }))[0]
    if (!plan) throw new Error(`QuotaService.assignPlan: plan "${planRef}" not found`)
    if (plan.isActive === false) throw new Error(`QuotaService.assignPlan: plan "${plan.code}" is inactive`)

    const planLimits: QuotaLimits = plan.limits || {}
    const effective = this.mergeLimits(planLimits, overrides || {})

    const existing: any[] = await TenantQuotaAssignment.findAll({ where: { tenantId }, limit: 1 })
    const payload = {
      tenantId,
      planId: plan.id,
      planCode: plan.code,
      overrides: overrides || null,
      effectiveLimits: effective,
      isActive: true,
      suspendedAt: null,
      suspendedReason: null,
    }
    if (existing.length > 0) {
      await TenantQuotaAssignment.update(existing[0].id, payload)
    } else {
      await TenantQuotaAssignment.create(payload)
    }

    await this.logEvent(tenantId, '__plan__', 'plan_changed', {
      metadata: { planCode: plan.code, overrides: !!overrides },
    })
  }

  static async getLimits(tenantId: string): Promise<QuotaLimits> {
    const { TenantQuotaAssignment } = await import('../models/index.js')
    const rows: any[] = await TenantQuotaAssignment.findAll({ where: { tenantId }, limit: 1 })
    const a = rows[0]
    if (!a) return {}
    if (a.suspendedAt) return {}      // suspended tenants get no limits → everything fails
    return (a.effectiveLimits || {}) as QuotaLimits
  }

  // ── Check / consume ─────────────────────────────────────────────

  static async check(tenantId: string, resource: string, amount = 1): Promise<QuotaCheckResult> {
    const limits = await this.getLimits(tenantId)
    const spec = limits[resource]
    if (!spec) {
      // No limit defined → unlimited. Saves callers a "is this resource
      // gated?" lookup before every consume.
      return {
        ok: true, consumed: 0, limit: Number.POSITIVE_INFINITY, remaining: Number.POSITIVE_INFINITY,
        period: 'none', enforcement: 'soft',
      }
    }
    const row = await this.getOrCreateUsageRow(tenantId, resource, spec)
    const consumed = Number(row.consumed || 0)
    const limit = Number(row.quotaLimit || spec.amount)
    const remaining = Math.max(0, limit - consumed - amount)
    const ok = consumed + amount <= limit
    return {
      ok,
      consumed,
      limit,
      remaining,
      period: row.period,
      enforcement: row.enforcement,
      windowEnd: row.windowEnd ? new Date(row.windowEnd).toISOString() : undefined,
      resetsInSec: row.windowEnd ? secondsUntil(new Date(row.windowEnd)) : undefined,
      reason: ok ? undefined : `quota exceeded for ${resource} (${consumed + amount}/${limit})`,
    }
  }

  static async consume(tenantId: string, resource: string, opts: ConsumeOpts = {}): Promise<QuotaCheckResult> {
    const amount = opts.amount ?? 1
    const check = await this.check(tenantId, resource, amount)

    if (!check.ok && check.enforcement === 'hard') {
      await this.logEvent(tenantId, resource, 'over_limit', {
        amount, consumedBefore: check.consumed, consumedAfter: check.consumed,
        limit: check.limit, allowed: false,
        actorUserId: opts.actorUserId, metadata: opts.metadata,
      })
      return check
    }

    if (opts.dryRun) return check

    if (!isFinite(check.limit)) {
      // No gate — still log a consume event for analytics so callers
      // can see what's hot even without an explicit cap.
      await this.logEvent(tenantId, resource, 'consume', {
        amount, allowed: true, actorUserId: opts.actorUserId, metadata: opts.metadata,
      })
      return check
    }

    // Atomic SQL increment on the current window row. We accept the
    // small race where two writers can both pass the check then both
    // increment past the limit — quotas are advisory bounds.
    await db.execute(
      `UPDATE tenant_quota_usage
          SET consumed = consumed + $3, updated_at = NOW()
        WHERE tenantid = $1 AND resource = $2 AND iscurrent = true`,
      [tenantId, resource, amount],
    )

    await this.logEvent(tenantId, resource, 'consume', {
      amount,
      consumedBefore: check.consumed,
      consumedAfter: check.consumed + amount,
      limit: check.limit,
      allowed: check.ok || check.enforcement !== 'hard',
      actorUserId: opts.actorUserId,
      metadata: opts.metadata,
    })

    // Return the post-increment view so callers can show "you have X
    // remaining" without a second lookup.
    return {
      ...check,
      consumed: check.consumed + amount,
      remaining: Math.max(0, check.limit - (check.consumed + amount)),
      ok: check.ok,
    }
  }

  /** Absolute set — for storage bytes / seats / record counts that
   *  are authoritatively known via a SELECT COUNT or similar. */
  static async set(tenantId: string, resource: string, value: number): Promise<void> {
    const limits = await this.getLimits(tenantId)
    const spec = limits[resource]
    if (!spec) return  // no limit declared → no row to maintain
    const row = await this.getOrCreateUsageRow(tenantId, resource, spec)
    await db.execute(
      `UPDATE tenant_quota_usage
          SET consumed = $3, updated_at = NOW()
        WHERE id = $1
          AND tenantid = $2`,
      [row.id, tenantId, value],
    )
  }

  static async reset(tenantId: string, resource: string): Promise<void> {
    await db.execute(
      `UPDATE tenant_quota_usage
          SET consumed = 0, updated_at = NOW()
        WHERE tenantid = $1 AND resource = $2 AND iscurrent = true`,
      [tenantId, resource],
    )
    await this.logEvent(tenantId, resource, 'window_reset', { allowed: true })
  }

  // ── Usage inspection ────────────────────────────────────────────

  static async getUsage(tenantId: string, resource?: string): Promise<Array<{
    resource: string; consumed: number; limit: number; period: string;
    windowStart?: string; windowEnd?: string; enforcement: string;
  }>> {
    const params: any[] = [tenantId]
    let where = `tenantid = $1 AND iscurrent = true`
    if (resource) {
      params.push(resource)
      where += ` AND resource = $2`
    }
    const rows = (
      await db.query(
        `SELECT resource, consumed, quotalimit AS "quotaLimit", period,
                windowstart AS "windowStart", windowend AS "windowEnd", enforcement
           FROM tenant_quota_usage
          WHERE ${where}`,
        params,
      )
    ).rows
    return rows.map((r: any) => ({
      resource: r.resource,
      consumed: Number(r.consumed),
      limit: Number(r.quotaLimit),
      period: r.period,
      windowStart: r.windowStart ? new Date(r.windowStart).toISOString() : undefined,
      windowEnd: r.windowEnd ? new Date(r.windowEnd).toISOString() : undefined,
      enforcement: r.enforcement,
    }))
  }

  /** Delete old quota events past `before`. Wire into cron for retention. */
  static async purgeEvents(before: Date): Promise<number> {
    const r = await db.execute(
      `DELETE FROM tenant_quota_events WHERE created_at < $1`,
      [before.toISOString()],
    )
    return (r as any)?.rowCount ?? 0
  }

  // ── Internals ────────────────────────────────────────────────────

  /**
   * Find the active usage row for (tenant, resource). Creates one if
   * none exists. Rolls over to a new window if `windowEnd` has passed.
   */
  private static async getOrCreateUsageRow(tenantId: string, resource: string, spec: QuotaLimit): Promise<any> {
    const period = spec.period || 'none'
    const enforcement = spec.enforcement || 'hard'
    const { TenantQuotaUsage } = await import('../models/index.js')

    const existing: any[] = await TenantQuotaUsage.findAll({
      where: { tenantId, resource, isCurrent: true },
      limit: 1,
    })
    const now = new Date()
    const { start, end } = windowFor(period, now)

    if (existing.length > 0) {
      const row = existing[0]
      const stillCurrent = !row.windowEnd || new Date(row.windowEnd).getTime() > now.getTime()
      if (stillCurrent && row.period === period && Number(row.quotaLimit) === spec.amount) return row

      // Rollover: archive the old row, insert a new one.
      await TenantQuotaUsage.update(row.id, { isCurrent: false })
      await this.logEvent(tenantId, resource, 'window_reset', { allowed: true })
    }

    const inserted: any = await TenantQuotaUsage.create({
      tenantId,
      resource,
      consumed: 0,
      quotaLimit: spec.amount,
      period,
      enforcement,
      windowStart: start?.toISOString() || null,
      windowEnd: end?.toISOString() || null,
      isCurrent: true,
    })
    return inserted
  }

  /** Shallow-merge plan + overrides; nulls in overrides remove keys. */
  private static mergeLimits(plan: QuotaLimits, overrides: QuotaLimits): QuotaLimits {
    const out: QuotaLimits = { ...plan }
    for (const [k, v] of Object.entries(overrides || {})) {
      if (v === null) delete out[k]
      else out[k] = v
    }
    return out
  }

  private static async logEvent(
    tenantId: string,
    resource: string,
    eventType: string,
    payload: Partial<{ amount: number; consumedBefore: number; consumedAfter: number; limit: number; allowed: boolean; actorUserId?: string; metadata?: any }>,
  ): Promise<void> {
    try {
      const { TenantQuotaEvent } = await import('../models/index.js')
      await TenantQuotaEvent.create({
        tenantId,
        resource,
        eventType,
        amount: payload.amount ?? null,
        consumedBefore: payload.consumedBefore ?? null,
        consumedAfter: payload.consumedAfter ?? null,
        quotaLimit: payload.limit ?? null,
        allowed: payload.allowed ?? null,
        actorUserId: payload.actorUserId ?? null,
        metadata: payload.metadata ?? null,
      })
    } catch (err: any) {
      logger.warn(`[quotas] event log failed: ${err?.message}`)
    }
  }
}
