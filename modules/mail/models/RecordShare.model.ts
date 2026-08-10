import { BaseModel, Model } from '@buildlish/core'

/**
 * Per-record sharing grant. Backs the "Share" section of the form
 * sidebar. Grants a specific user access to a specific record above
 * whatever role-based permissions they already have. Read as
 * "the record was shared with X by Y at time T, at permission P".
 *
 * Not a substitute for role-based ACLs — those still gate WHO CAN
 * see the model at all. RecordShare only adds record-level grants
 * on top: e.g. a customer-support user who normally can't see
 * Payroll records is allowed to see this ONE payroll record because
 * the manager shared it with them for troubleshooting.
 */
@Model({
  tableName: 'record_shares',
  timestamps: true,
  softDelete: false,
  audit: true,          // Sharing is a security-relevant action; log it.
  multiTenant: true,
})
export class RecordShare extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Polymorphic target.
    model:     { type: 'string', required: true, length: 100 },
    record_id: { type: 'string', required: true, length: 100 },

    // Who the record is shared with.
    shared_with_user_id: {
      type: 'uuid',
      required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },

    // Who did the sharing. Nullable because a share can outlive its
    // grantor (e.g. after that user leaves the org and their user
    // row is soft-deleted).
    shared_by_user_id: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
    },

    // Grant level. Kept as a plain enum instead of a bitfield so the
    // UI can show it verbatim and future levels don't need a bit-map
    // migration.
    permission: {
      type: 'enum',
      values: ['view', 'comment', 'edit'],
      default: 'view',
      required: true,
    },

    // Optional expiry — sharing "just for today" is a common ask.
    // NULL means the share persists until explicitly revoked.
    expires_at: { type: 'datetime' },

    // Free-text reason the grantor entered ("reviewing for close");
    // shown in the share list as a tooltip.
    note: { type: 'string', length: 500 },
  }

  static indexes = [
    // Unique — a given user can only be shared a given record once.
    // Re-sharing bumps the existing row's permission/expiry, not a
    // duplicate row.
    { columns: ['model', 'record_id', 'shared_with_user_id'], unique: true },
    // "What have I been shared?" lookups.
    { columns: ['shared_with_user_id'] },
    // Expiry sweeper — cheap to scan when there are few active shares.
    { columns: ['expires_at'] },
  ]

  static relations = {
    sharedWith: { type: 'belongsTo', model: 'User', foreignKey: 'shared_with_user_id' },
    sharedBy:   { type: 'belongsTo', model: 'User', foreignKey: 'shared_by_user_id' },
  }
}
