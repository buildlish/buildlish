import { BaseModel, Model } from '@buildlish/core'

/**
 * FieldLock — soft, informational lock on a (record, field) pair.
 *
 * "Soft" = the lock is a hint to the UI, NOT enforced by the write
 * path. Concurrent writes are still resolved by the record-level
 * version field on BaseModel (optimistic concurrency). The lock just
 * lets clients render "you're about to overwrite X's edit" warnings
 * before the conflict happens.
 *
 * Why a DB row, not pure in-memory:
 *   • Multi-pod deployments need cross-pod visibility — memory alone
 *     means a user on pod A can't see a lock taken on pod B
 *   • Survives gateway restart (a 30-second editor expecting their
 *     lock to persist past a deploy bounce)
 *   • Joins with the audit trail when investigating conflicts
 *
 * The in-memory layer (PresenceService) caches active locks for
 * sub-millisecond reads on the hot WebSocket path; the DB is the
 * source of truth + cross-pod sync.
 *
 * Expiry: every lock has `expiresAt`. The PresenceService bumps it
 * on activity (heartbeat / cursor move) and lets it lapse naturally
 * when the editor's tab closes. A daily sweep drops expired rows.
 */
@Model({
  tableName: 'presence_field_locks',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false,
})
export class FieldLock extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    model: { type: 'string', required: true, length: 100 },
    recordId: { type: 'string', required: true, length: 100 },
    fieldName: { type: 'string', required: true, length: 200 },

    userId: { type: 'uuid', required: true },
    userDisplay: { type: 'string', length: 200 },        // denormalised for UI rendering
    userAvatar: { type: 'string', length: 500 },         // ditto

    // Where the editor's cursor / selection is, for live-render of a
    // remote caret. Optional — most field types don't need it.
    cursorPosition: { type: 'integer' },
    selectionStart: { type: 'integer' },
    selectionEnd: { type: 'integer' },

    // Bumped by the service on every heartbeat / cursor move.
    expiresAt: { type: 'timestamptz', required: true },
    lockedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    // Single hot lookup: "is anyone else editing this field right now?"
    { columns: ['model', 'recordId', 'fieldName'], name: 'idx_field_lock_field' },
    // Sweep + the "what is user X currently holding?" panel
    { columns: ['userId'], name: 'idx_field_lock_user' },
    { columns: ['expiresAt'], name: 'idx_field_lock_expiry' },
  ]
}
