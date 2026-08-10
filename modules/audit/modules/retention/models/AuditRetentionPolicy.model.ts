import { BaseModel, Model } from '@buildlish/core'

/**
 * AuditRetentionPolicy — what the sweeper does with rows of a given
 * (tenant, entity_type) pair.
 *
 *   hotDays    — keep full rows for this many days. After this, the
 *                sweeper rolls them into AuditRollup and deletes from
 *                audit_logs.
 *   warmDays   — keep AuditRollup rows for this many days. After
 *                this, rollups are deleted too. Set to 0 to delete
 *                immediately on rollup; -1 to keep forever.
 *   archive    — when true, the sweeper exports doomed rows to object
 *                storage as compressed JSONL before deletion. Restore
 *                via `AuditRetentionService.restore(snapshotId)`.
 *
 * Scoping:
 *   tenantId NULL + entityType NULL = default for every tenant.
 *   tenantId NULL + entityType set  = global default for this entity.
 *   tenantId set  + entityType NULL = tenant-wide override.
 *   tenantId set  + entityType set  = most specific; wins.
 *
 * The sweeper walks the policies most-specific-first and stops at the
 * first match per (tenant, entity_type) encountered in audit_logs.
 */
@Model({
  tableName: 'audit_retention_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,    // policies are platform-wide (with tenant scope as a column)
  acl: false,
})
export class AuditRetentionPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Scope — both nullable for fall-through matching.
    tenantId: { type: 'uuid' },
    entityType: { type: 'string', length: 100 },

    // Windows (days)
    hotDays: { type: 'integer', default: 90, required: true },
    warmDays: { type: 'integer', default: 275 },        // 90 + 275 = 1 year total
    archive: { type: 'boolean', default: false },

    // Sampling — when rolling up, keep only N example rows per entity
    // per day. Cuts rollup size on chatty entities (e.g. queue jobs).
    sampleRowsPerDay: { type: 'integer', default: 5 },

    isActive: { type: 'boolean', default: true },
    notes: { type: 'text' },
  }

  static indexes = [
    // Lookup pattern: WHERE tenantId = ? AND entityType = ? — partial
    // matches walk in priority order (specific → generic).
    { columns: ['tenantId', 'entityType'], unique: true, name: 'uq_audit_retention_scope' },
    { columns: ['isActive'] },
  ]
}
