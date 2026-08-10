/**
 * Quota module — public types.
 *
 * Resource codes are dotted strings: `<domain>.<noun>.<unit?>`.
 *   • `api.calls.per_minute`      — rate-limited API requests
 *   • `api.calls.per_day`         — daily cap
 *   • `storage.bytes`             — total bytes stored
 *   • `users.seats`               — active user count
 *   • `ai.tokens.per_month`       — LLM token spend
 *   • `records.<tableName>`       — row count cap per model
 *
 * Periods are inclusive at the start, exclusive at the end —
 * `[windowStart, windowEnd)`. `none` means a static cap (compare
 * current consumed to limit; no reset).
 */

export type QuotaPeriod = 'none' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year'
export type QuotaEnforcement = 'hard' | 'soft' | 'throttle'

export interface QuotaLimit {
  amount: number
  period?: QuotaPeriod
  enforcement?: QuotaEnforcement
}

/** Spec used when seeding a plan. `null` value explicitly removes
 *  the resource from a plan's effective limits. */
export type QuotaLimits = Record<string, QuotaLimit | null>

export interface QuotaCheckResult {
  ok: boolean                    // false → over limit
  consumed: number
  limit: number
  remaining: number
  period: QuotaPeriod
  enforcement: QuotaEnforcement
  windowEnd?: string             // ISO; null for static caps
  resetsInSec?: number           // seconds until window rollover
  reason?: string                // human-readable error when !ok
}

export interface ConsumeOpts {
  amount?: number                // default 1
  actorUserId?: string
  metadata?: Record<string, any>
  /** When true, runs through the check but does NOT increment.
   *  Used by middleware that wants to inspect quota first then
   *  conditionally allow the request to consume. */
  dryRun?: boolean
}
