import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentAttachment — polymorphic link between a Document and any
 * record in any module. One document can attach to many records (the
 * same NDA covers multiple deals); one record can have many documents.
 *
 * This is the cornerstone of "no new API per use case" — when a sales
 * module wants to attach a contract to a Deal, it inserts a row here
 * with `relatedModel='sales_deals'`, `relatedRecordId=<deal id>`. No
 * documents-side endpoint needed.
 *
 * Odoo's `documents.document.res_model`/`res_id` is N:1 only; ours is
 * N:N, which is the right shape for shared/legal documents.
 */
@Model({
  tableName: 'doc_document_attachments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentAttachment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    documentId: { type: 'uuid', required: true, reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },

    // ─── Polymorphic target ────────────────────────────────────────
    relatedModel: { type: 'string', required: true, length: 100 },              // table name
    relatedRecordId: { type: 'uuid', required: true },
    relatedRecordCode: { type: 'string', length: 100 },                         // denorm display
    relatedRecordName: { type: 'string', length: 300 },                         // denorm display

    // ─── Semantic role (declared by the attaching module) ──────────
    relationKind: {
      type: 'enum',
      enumName: 'doc_attachment_relation_kind_enum',
      enum: ['general', 'original', 'signed_copy', 'amendment', 'supporting_evidence', 'proof_of_identity', 'proof_of_address', 'proof_of_payment', 'photo_of_goods', 'contract', 'invoice_pdf', 'tax_certificate', 'audit_evidence', 'communication', 'response_to_request', 'reference_only'],
      default: 'general',
      required: true,
    },
    relationLabel: { type: 'string', length: 200 },                             // user-supplied display label

    sequence: { type: 'integer', default: 100 },
    isPrimary: { type: 'boolean', default: false },                             // default doc for this (record, relationKind) tuple

    attachedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    attachedViaModule: { type: 'string', length: 100 },                         // module code that created the attachment

    // ─── Validity on the target ────────────────────────────────────
    isReplacedBy: { type: 'uuid', reference: { table: 'doc_document_attachments', field: 'id', onDelete: 'SET NULL' } },     // amendment chain
    isVoidedAt: { type: 'datetime' },
    voidReason: { type: 'string', length: 300 },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['documentId'] },
    { columns: ['relatedModel', 'relatedRecordId'] },
    { columns: ['relatedModel', 'relatedRecordId', 'isPrimary'] },
    { columns: ['relatedModel', 'relatedRecordId', 'relationKind'] },
    { columns: ['relationKind'] },
    { columns: ['attachedViaModule'] },
  ]
}
