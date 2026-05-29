import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentRequestItem — one expected document inside a DocumentRequest.
 * Says "we need a Passport from you", "we also need a Bank Statement",
 * etc. Recipients upload N files per item (DocumentType.multipleAllowed).
 *
 * The portal renders items as a checklist; each item shows its status,
 * help text, sample file, and accepts uploads via drag-drop / camera.
 */
@Model({
  tableName: 'doc_request_items',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentRequestItem extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    requestId: { type: 'uuid', required: true, reference: { table: 'doc_requests', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    // ─── What we want ──────────────────────────────────────────────
    typeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'RESTRICT' } },
    typeCode: { type: 'string', length: 80 },                                   // denorm

    // Per-item overrides of DocumentType defaults
    label: { type: 'string', length: 200 },                                     // override DocumentType.name for this request
    instructions: { type: 'text' },                                             // override DocumentType.customerInstructions
    sampleFileUrl: { type: 'string', length: 500 },                             // override DocumentType.sampleFileUrl

    isRequired: { type: 'boolean', default: true },
    multipleAllowed: { type: 'boolean', default: false },
    minFiles: { type: 'integer', default: 1 },
    maxFiles: { type: 'integer' },

    // Override DocumentType.fieldSchema for fields the recipient must fill in
    requiredFieldKeys: { type: 'jsonb' },                                       // ['passport_number','expiry_date']
    extraFieldSchema: { type: 'jsonb' },                                        // additional one-off fields not on the type

    // ─── State per item ────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'doc_request_item_state_enum',
      enum: ['awaiting_upload', 'partial', 'submitted', 'auto_validated', 'awaiting_review', 'accepted', 'rejected', 'changes_requested', 'waived', 'skipped'],
      required: true,
      default: 'awaiting_upload',
    },

    submittedAt: { type: 'datetime' },
    acceptedAt: { type: 'datetime' },
    rejectedAt: { type: 'datetime' },
    rejectionReason: { type: 'string', length: 500 },
    reviewerComment: { type: 'text' },
    waivedReason: { type: 'string', length: 300 },
    waivedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Uploaded documents (cached counters) ──────────────────────
    documentsUploadedCount: { type: 'integer', default: 0 },
    primaryDocumentId: { type: 'uuid', reference: { table: 'doc_documents', field: 'id', onDelete: 'SET NULL' } },
    documentIds: { type: 'jsonb' },                                             // [Document ids submitted for this item]

    // ─── Validation outcome (rolled up from each Document) ─────────
    validationState: {
      type: 'enum',
      enumName: 'doc_request_item_validation_state_enum',
      enum: ['not_run', 'passed', 'warnings', 'failed', 'mixed'],
      default: 'not_run',
    },
    validationIssues: { type: 'jsonb' },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['requestId', 'sequence'] },
    { columns: ['typeId'] },
    { columns: ['state'] },
    { columns: ['validationState'] },
    { columns: ['primaryDocumentId'] },
  ]
}
