import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentFieldValue — one structured field captured from a Document,
 * keyed by the DocumentType's declared `fieldSchema`.
 *
 * Why a separate table not jsonb on Document?
 *   - Indexable: GIN on (typeId, fieldKey) plus typed columns lets
 *     "passport_expiry < today+60d" run in milliseconds.
 *   - Versioned per source: an OCR pass writes one set of values; a
 *     manual review writes another; we keep both with `source` to power
 *     "show me only human-verified expiry dates" reports.
 *   - Cross-document queries: "any document where iban = X" is one
 *     query without scanning every doc's jsonb.
 */
@Model({
  tableName: 'doc_document_field_values',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentFieldValue extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    documentId: { type: 'uuid', required: true, reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },
    typeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },          // denorm for type-scoped scans

    fieldKey: { type: 'string', required: true, length: 80 },                   // matches a key in DocumentType.fieldSchema
    fieldLabel: { type: 'string', length: 200 },                                // denorm from schema (locale-defaulted)
    fieldGroup: { type: 'string', length: 60 },                                 // optional grouping (e.g. 'identity','bank')

    // ─── Typed value columns — only one is populated per row ───────
    valueType: {
      type: 'enum',
      enumName: 'doc_field_value_type_enum',
      enum: ['string', 'number', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'currency_amount', 'enum', 'json', 'reference'],
      required: true,
      default: 'string',
    },
    valueString: { type: 'string', length: 2000 },
    valueNumber: { type: 'decimal', precision: 24, scale: 6 },
    valueInteger: { type: 'bigint' },
    valueBoolean: { type: 'boolean' },
    valueDate: { type: 'date' },
    valueDatetime: { type: 'datetime' },
    valueCurrencyCode: { type: 'string', length: 3 },                           // companion to currency_amount
    valueEnumCode: { type: 'string', length: 100 },
    valueJson: { type: 'jsonb' },
    valueReferenceModel: { type: 'string', length: 100 },                       // when valueType='reference'
    valueReferenceId: { type: 'uuid' },

    // ─── Provenance ─────────────────────────────────────────────────
    source: {
      type: 'enum',
      enumName: 'doc_field_value_source_enum',
      enum: ['ocr', 'llm_extraction', 'manual_entry', 'request_portal', 'rule_derived', 'imported', 'corrected'],
      required: true,
      default: 'ocr',
    },
    sourceModelId: { type: 'string', length: 100 },                             // e.g. 'gpt-4o','azure_form_recognizer'
    extractionConfidence: { type: 'decimal', precision: 5, scale: 4 },
    extractedAt: { type: 'datetime' },
    extractedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Override chain ────────────────────────────────────────────
    isCurrent: { type: 'boolean', default: true, required: true },              // false when superseded by manual override
    overridesValueId: { type: 'uuid', reference: { table: 'doc_document_field_values', field: 'id', onDelete: 'SET NULL' } },

    // ─── Validation outcome (from DocumentType.validationRules) ────
    validationState: {
      type: 'enum',
      enumName: 'doc_field_validation_state_enum',
      enum: ['not_validated', 'passed', 'warning', 'failed', 'waived'],
      default: 'not_validated',
    },
    validationMessage: { type: 'string', length: 500 },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['documentId'] },
    { columns: ['typeId', 'fieldKey'] },
    { columns: ['documentId', 'fieldKey'] },
    { columns: ['fieldKey', 'valueString'] },
    { columns: ['fieldKey', 'valueDate'] },
    { columns: ['valueReferenceModel', 'valueReferenceId'] },
    { columns: ['isCurrent'] },
    { columns: ['source'] },
  ]
}
