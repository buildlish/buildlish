import { BaseModel, Model } from '@buildlish/core'

/**
 * TenantQuotaUsage — current counter for one (tenant, resource).
 *
 * One row per active period. Time-based resources (per-minute,
 * per-day, etc.) get a new row at the period boundary instead of
 * mutating the old one — keeps a clean audit trail of past usage
 * without dragging window-reset logic into the hot path.
 *
 * Window contract:
 *   • `windowStart` / `windowEnd` define the period. For static caps
 *     (period='none') both are NULL.
 *   • `consumed` is the running total within the window.
 *   • `limit` is the snapshotted limit at the start of the window.
 *     Re-snapshotted on plan change or override edit.
 *   • A new row is inserted when the wall clock crosses `windowEnd`.
 *     The old row stays for forensics; QuotaService.gc() can prune.
 *
 * Concurrency: `consumed` updates happen via SQL increment to avoid
 * read-modify-write races across workers. Even with that, two writers
 * past the limit on the same instant could both succeed by 1; quotas
 * are advisory bounds, not hard ACL boundaries.
 */
@Model({
  tableName: 'tenant_quota_usage',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class TenantQuotaUsage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    tenantId: { type: 'uuid', required: true },
    resource: { type: 'string', required: true, length: 100 },

    consumed: { type: 'bigint', default: 0 },
    quotaLimit: { type: 'bigint', default: 0 },     // snapshotted from plan ("limit" is a Postgres reserved word)
    period: {
      type: 'enum',
      enumName: 'tenant_quota_period_enum',
      enum: ['none', 'minute', 'hour', 'day', 'week', 'month', 'year'],
      default: 'none',
    },

    windowStart: { type: 'timestamptz' },
    windowEnd: { type: 'timestamptz' },

    // Mark the active window row so lookups can skip historical rows
    // without parsing dates. Exactly one row per (tenant, resource)
    // should have isCurrent=true at any given moment.
    isCurrent: { type: 'boolean', default: true },
    enforcement: {
      type: 'enum',
      enumName: 'tenant_quota_enforcement_enum',
      enum: ['hard', 'soft', 'throttle'],
      default: 'hard',
    },
  }

  static indexes = [
    { columns: ['tenantId', 'resource', 'isCurrent'], name: 'idx_quota_usage_lookup' },
    { columns: ['tenantId', 'resource', 'windowStart'], name: 'idx_quota_usage_history' },
    { columns: ['windowEnd'] },
  ]
}
