import { BaseModel, Model } from '@buildlish/core'

/**
 * Document template — a parameterised document blueprint
 * (offer letter, NDA, increment letter, exit interview form). Used to
 * generate `hr_documents` rows from a template + merge fields, and to
 * power `hr_document_requests` (the "please upload X" flow).
 */
@Model({
  tableName: 'hr_document_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    categoryId: { type: 'uuid', reference: { table: 'hr_document_categories', field: 'id', onDelete: 'SET NULL' } },

    templateKind: {
      type: 'enum',
      enumName: 'hr_doc_template_kind_enum',
      enum: ['offer_letter', 'nda', 'employment_contract', 'increment_letter', 'promotion_letter', 'warning_letter', 'experience_letter', 'relieving_letter', 'exit_form', 'consent_form', 'training_certificate', 'policy_acknowledgement', 'upload_request', 'custom'],
      required: true,
    },

    body: { type: 'text' },
    mergeFields: { type: 'jsonb' },
    fileUrl: { type: 'string', length: 500 },
    pdfUrl: { type: 'string', length: 500 },
    language: { type: 'string', length: 10, default: 'en_US' },

    triggerEvent: { type: 'string', length: 100 },
    autoIssue: { type: 'boolean', default: false },
    requiresEsign: { type: 'boolean', default: false },
    requiresAcknowledgement: { type: 'boolean', default: false },
    requiresExpiry: { type: 'boolean', default: false },
    defaultExpiryDays: { type: 'integer' },

    appliesToContext: {
      type: 'enum',
      enumName: 'hr_doc_template_context_enum',
      enum: ['onboarding', 'offboarding', 'mid_employment', 'recruitment', 'compensation', 'performance', 'loan', 'expense', 'any'],
      default: 'any',
    },
    eligibleEmploymentTypes: { type: 'jsonb' },
    eligibleCountries: { type: 'jsonb' },
    eligibleGradeIds: { type: 'jsonb' },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    version: { type: 'integer', default: 1 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['templateKind'] },
    { columns: ['appliesToContext'] },
    { columns: ['triggerEvent'] },
  ]
}
