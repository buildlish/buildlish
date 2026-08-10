import { BaseModel, Model } from '@buildlish/core'

/**
 * TenantQuotaEvent — every check / consume / over-limit / reset event.
 *
 * Kept thin (no plan snapshot, no usage payload) because the table
 * is write-heavy: every API call against a rate-limited resource
 * generates one row. Index supports the most common queries —
 * "what blocked tenant X yesterday?" and "show me the over-limit
 * events for resource Y this hour".
 *
 * Recommended retention: 7-30 days, then archive to object storage
 * via a cron sweep. The QuotaService.purgeEvents() helper takes a
 * `before` date and bulk-deletes — call from the existing cron module.
 */
@Model({
  tableName: 'tenant_quota_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class TenantQuotaEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    tenantId: { type: 'uuid', required: true },
    resource: { type: 'string', required: true, length: 100 },
    eventType: {
      type: 'enum',
      enumName: 'tenant_quota_event_type_enum',
      enum: ['check', 'consume', 'over_limit', 'window_reset', 'plan_changed', 'override_changed', 'suspended', 'resumed'],
      required: true,
    },
    amount: { type: 'bigint' },                 // amount checked/consumed/reset
    consumedBefore: { type: 'bigint' },          // running total before this event
    consumedAfter: { type: 'bigint' },           // running total after
    quotaLimit: { type: 'bigint' },              // limit at the time ("limit" is a Postgres reserved word)
    allowed: { type: 'boolean' },                // outcome — true if request proceeded
    actorUserId: { type: 'uuid' },               // who triggered, if known
    metadata: { type: 'json' },                  // free-form context (request path, etc.)
  }

  static indexes = [
    { columns: ['tenantId', 'resource', 'created_at'], name: 'idx_quota_events_tenant_resource' },
    { columns: ['eventType', 'created_at'], name: 'idx_quota_events_type' },
    { columns: ['allowed', 'created_at'], name: 'idx_quota_events_outcome' },
  ]
}
