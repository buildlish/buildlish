import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentType — the data-driven taxonomy that makes documents
 * universal. Admins define types ("Passport", "Trade License", "Bank
 * Statement", "Lease Agreement") with their own field schema, validation
 * rules, expiry policy, and AI extraction template. NO code change is
 * needed to add a new type — the request flow, validation engine, and
 * UI all read this table.
 *
 * The schema-on-data design means each document attaches structured
 * field values (DocumentFieldValue rows) keyed by the field definitions
 * declared here. Reports can then answer "which passports expire in 60
 * days?" by joining doc_documents + doc_document_field_values + doc_types
 * without a single hardcoded model per type.
 *
 *   `domainHints` lets each ERP module suggest types relevant to its
 *   records: hr modules suggest 'employment_contract','national_id'; sales
 *   suggests 'purchase_order','customer_letter'; finance suggests
 *   'invoice_pdf','bank_statement'. Types are *not* exclusive to a
 *   domain — any record in any module can attach any type.
 */
@Model({
  tableName: 'doc_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },         // 'passport','iban_letter','sla'
    name: { type: 'string', required: true, length: 200 },
    namePlural: { type: 'string', length: 200 },
    description: { type: 'text' },
    helpText: { type: 'text' },                                                  // shown to uploader on the request portal

    parentTypeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },                                // materialised tree for taxonomy queries

    category: {
      type: 'enum',
      enumName: 'doc_type_category_enum',
      enum: ['identity', 'corporate', 'financial', 'tax', 'legal', 'hr', 'medical', 'insurance', 'logistics', 'technical', 'marketing', 'media', 'communication', 'compliance', 'other'],
      required: true,
      default: 'other',
    },

    // ─── Discovery / suggestions ───────────────────────────────────
    domainHints: { type: 'jsonb' },                                              // ['hr','accounting'] — modules that surface this in their pickers
    aliases: { type: 'jsonb' },                                                  // ['نسخة جواز السفر','passport copy'] — i18n + search
    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 20 },
    sequence: { type: 'integer', default: 100 },

    // ─── File constraints ──────────────────────────────────────────
    allowedMimeTypes: { type: 'jsonb' },                                         // ['application/pdf','image/*']
    maxFileBytes: { type: 'bigint' },
    minPageCount: { type: 'integer' },
    maxPageCount: { type: 'integer' },
    requireColor: { type: 'boolean', default: false },
    requireSignature: { type: 'boolean', default: false },
    requireOriginal: { type: 'boolean', default: false },                        // not a scan/photo

    // ─── Structured fields (the "dynamic schema") ──────────────────
    fieldSchema: { type: 'jsonb' },
    /**
     * [
     *   { key: 'passport_number', label: 'Passport No.', type: 'string', required: true, regex: '^[A-Z0-9]{6,12}$' },
     *   { key: 'expiry_date', label: 'Expires', type: 'date', required: true, mustBe: '>today+6m' },
     *   { key: 'nationality', label: 'Nationality', type: 'enum', options: [...] }
     * ]
     */

    // ─── Validation rules (declarative — engine evaluates per upload) ──
    validationRules: { type: 'jsonb' },
    /**
     * [
     *   { kind: 'field_value', field: 'expiry_date', op: '>', expr: 'today + 180d', severity: 'error',
     *     message: 'Passport must be valid for 6+ months' },
     *   { kind: 'ocr_match', expression: '/UTILITY\\s+BILL/i', severity: 'warning' },
     *   { kind: 'file_size', op: '<', value: 10485760, severity: 'error' }
     * ]
     */

    // ─── Expiry / renewal ─────────────────────────────────────────
    hasExpiry: { type: 'boolean', default: false },
    expiryFieldKey: { type: 'string', length: 60 },                              // which fieldSchema key carries the expiry date
    warnBeforeExpiryDays: { type: 'jsonb' },                                     // [90, 30, 7] — escalation
    autoArchiveOnExpiry: { type: 'boolean', default: false },
    renewalCadenceMonths: { type: 'integer' },                                   // ask again every N months

    // ─── AI extraction template (OCR / LLM) ────────────────────────
    extractionTemplate: { type: 'jsonb' },
    /**
     * { kind: 'llm_prompt' | 'regex_set' | 'donut' | 'aws_textract' | 'azure_form_recognizer',
     *   prompt: 'Extract passport_number, expiry_date, nationality from this image…',
     *   targetFields: ['passport_number','expiry_date','nationality'] }
     */
    aiAutoExtract: { type: 'boolean', default: false },                          // run on upload?
    aiConfidenceThreshold: { type: 'decimal', precision: 5, scale: 4, default: '0.80' },

    // ─── Privacy / sensitivity defaults ────────────────────────────
    defaultSensitivity: {
      type: 'enum',
      enumName: 'doc_sensitivity_enum',
      enum: ['public', 'internal', 'confidential', 'restricted', 'pii', 'pci', 'phi'],
      default: 'internal',
    },
    redactionMask: { type: 'jsonb' },                                            // [{field, masking:'last_4_only'}]
    defaultRetentionDays: { type: 'integer' },
    requireLegalHoldReview: { type: 'boolean', default: false },

    // ─── Folder + access defaults ──────────────────────────────────
    defaultFolderId: { type: 'uuid', reference: { table: 'doc_folders', field: 'id', onDelete: 'SET NULL' } },
    defaultAccessLevel: {
      type: 'enum',
      enumName: 'doc_access_level_enum',
      enum: ['private', 'team', 'company', 'partner_shared', 'public_link'],
      default: 'team',
    },

    // ─── Request flow ──────────────────────────────────────────────
    isRequestable: { type: 'boolean', default: true },                           // can be added to a DocumentRequest?
    customerInstructions: { type: 'text' },                                      // shown to uploader on the public request portal
    sampleFileUrl: { type: 'string', length: 500 },                              // "here's what we need"
    multipleAllowed: { type: 'boolean', default: false },                        // can uploader submit multiple files?

    // ─── Lifecycle ──────────────────────────────────────────────────
    isSystem: { type: 'boolean', default: false },                               // ships with platform — cannot delete
    isActive: { type: 'boolean', default: true, required: true },
    deprecatedAt: { type: 'datetime' },
    supersededByTypeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },

    // ─── Telemetry (cached) ────────────────────────────────────────
    documentCount: { type: 'integer', default: 0 },
    requestCount: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'datetime' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category', 'sequence'] },
    { columns: ['isActive', 'isRequestable'] },
    { columns: ['parentTypeId'] },
    { columns: ['hasExpiry'] },
  ]
}
