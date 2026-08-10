import { BaseModel, Model } from '@buildlish/core'

/**
 * CoeditUpdate — append-only log of operations against a CoeditDocument.
 *
 * For the default 'log' backend, each update is a `{ text }` payload
 * that replaces the previous snapshot — effectively last-writer-wins
 * with full history. Adequate for short PR-style description fields.
 *
 * For 'yjs' the payload is the Y.Doc update bytes (base64). Subscribers
 * apply these to their local doc in order; the snapshot is the
 * compacted state vector.
 *
 * For 'ot' the payload is a transform op. The server runs operational
 * transform against concurrent ops before broadcasting.
 *
 * Compactor (cron, separate sweep): when `update_count > 200` for a
 * doc, fold the deltas into the snapshot and delete the old updates.
 */
@Model({
  tableName: 'coedit_updates',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false,
})
export class CoeditUpdate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    docId: { type: 'uuid', required: true, reference: { table: 'coedit_documents', field: 'id', onDelete: 'CASCADE' } },
    revision: { type: 'bigint', required: true },     // monotonic per doc

    /** Origin client id — for the "is this my own echo?" check on the
     *  publishing tab. Set by the WS handler from the socket id. */
    originSocketId: { type: 'string', length: 200 },
    userId: { type: 'uuid' },

    /** The actual delta. Shape per the doc's `backend`. */
    payload: { type: 'json', required: true },

    /** Lamport-ish counter for OT/CRDT engines that need ordering
     *  beyond the wall-clock created_at. */
    clientClock: { type: 'bigint' },
  }

  static indexes = [
    { columns: ['docId', 'revision'], unique: true, name: 'uq_coedit_update_revision' },
    { columns: ['docId', 'created_at'], name: 'idx_coedit_update_recent' },
  ]
}
