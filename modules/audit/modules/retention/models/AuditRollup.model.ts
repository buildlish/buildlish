import { BaseModel, Model } from '@buildlish/core'

/**
 * AuditRollup — compact daily aggregate of audit_logs rows.
 *
 * One row per (tenantId, entityType, entityId, day). Replaces the
 * raw rows from that day during the retention sweep so the hot
 * table stays bounded while the question "what changed on Y for
 * record X during week N" stays answerable.
 *
 * What's preserved:
 *   • action counts per kind (created / updated / deleted / workflow)
 *   • first + last actor per action kind
 *   • a small set of sampled diffs (configurable via the policy's
 *     `sampleRowsPerDay`) for forensics
 *   • the affected field set (union of every changed field that day)
 *
 * What's lost:
 *   • the exact per-row old/new payloads beyond the sample
 *   • exact timestamps (only the day boundary is kept)
 *   • metadata bodies (only the first metadata.requestId per action
 *     is preserved as a stitching key for full traces)
 *
 * Restore: AuditRetentionService keeps a separate archive flag on
 * the policy that uploads the rolled-up rows to object storage as
 * compressed JSONL before deletion. Archive restore is a follow-up
 * (the table + flag exist; the upload pipeline lives in the next
 * sprint).
 */
@Model({
  tableName: 'audit_rollups',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,        // tenantId is a column for cross-tenant ops audits
  acl: false,
})
export class AuditRollup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    tenantId: { type: 'uuid' },
    entityType: { type: 'string', required: true, length: 100 },
    entityId: { type: 'string', required: true, length: 100 },
    day: { type: 'date', required: true },           // UTC day bucket

    // Counts per action kind. Stored as a flat jsonb for forward-compat
    // (new action codes don't require a schema migration).
    actionCounts: { type: 'json', default: '{}' },   // { created: 3, updated: 12, deleted: 0, ... }
    totalCount: { type: 'integer', default: 0 },

    // Actor summary
    distinctUserIds: { type: 'json' },               // string[]
    firstActorUserId: { type: 'uuid' },
    lastActorUserId: { type: 'uuid' },
    firstAt: { type: 'timestamptz' },
    lastAt: { type: 'timestamptz' },

    // Union of every field whose old → new differed in any update
    // event that day. Useful for "did anyone touch X" queries.
    affectedFields: { type: 'json' },                // string[]

    // Random sample of full rows for triage. Capped by the policy's
    // `sampleRowsPerDay`. Stored as the raw audit_logs row shape
    // (action, oldValue, newValue, metadata) so reading code can
    // reuse the existing audit viewer without translation.
    samples: { type: 'json', default: '[]' },

    // Bookkeeping for the archive flow.
    archivedAt: { type: 'timestamptz' },
    archiveLocation: { type: 'string', length: 500 },
  }

  static indexes = [
    // Hot lookup — "history for this record": (tenantId, entityType, entityId, day desc)
    { columns: ['tenantId', 'entityType', 'entityId', 'day'], unique: true, name: 'uq_audit_rollups_record_day' },
    // Sweep candidate scan — rollups past warmDays.
    { columns: ['day'], name: 'idx_audit_rollups_day' },
    // Per-tenant operational queries.
    { columns: ['tenantId', 'day'], name: 'idx_audit_rollups_tenant_day' },
  ]
}
