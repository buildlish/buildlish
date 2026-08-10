import { BaseModel, Model } from '@buildlish/core'

/**
 * CoeditDocument — one row per (model, recordId, fieldName) being
 * co-edited. Holds the latest committed snapshot + a monotonic
 * `revision` clock. Updates append to coedit_updates and bump this
 * row's revision.
 *
 * "Snapshot + updates" pattern (vs storing only updates) keeps load
 * time bounded: a new joiner reads the snapshot once + replays only
 * updates with `revision > snapshotRevision`. The compactor (cron)
 * folds old updates into the snapshot when the update count grows
 * past a threshold.
 */
@Model({
  tableName: 'coedit_documents',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false,
})
export class CoeditDocument extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    model: { type: 'string', required: true, length: 100 },
    recordId: { type: 'string', required: true, length: 100 },
    fieldName: { type: 'string', required: true, length: 200 },

    /** Backend identifier — 'log' (default), 'yjs', 'ot'. Drives
     *  which adapter handles incoming ops. */
    backend: {
      type: 'enum',
      enumName: 'coedit_backend_enum',
      enum: ['log', 'yjs', 'ot'],
      default: 'log',
    },

    /** Last committed snapshot. Format depends on backend:
     *    log → { text: string }
     *    yjs → base64 of Y.Doc state
     *    ot  → { ops: any[]; baseline: string } */
    snapshot: { type: 'json' },
    snapshotRevision: { type: 'bigint', default: 0 },
    /** Monotonic revision. Bumped on every accepted update. */
    revision: { type: 'bigint', default: 0 },

    /** Last writer for "last edited by X" UX. */
    lastEditorUserId: { type: 'uuid' },
    lastEditedAt: { type: 'timestamptz' },
  }

  static indexes = [
    { columns: ['model', 'recordId', 'fieldName'], unique: true, name: 'uq_coedit_doc' },
    { columns: ['model', 'recordId'], name: 'idx_coedit_doc_record' },
  ]
}
