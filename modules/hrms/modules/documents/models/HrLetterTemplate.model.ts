import { BaseModel, Model } from '@buildlish/core'

/**
 * HR letter template — the parameterised body used to render an
 * `HrLetter`. Multiple templates per type let HR keep language
 * variants, branch-specific letterheads, addressee variants (bank
 * vs. embassy vs. HR vs. tenant landlord), and versioned wording.
 */
@Model({
  tableName: 'hr_hr_letter_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HrLetterTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    letterTypeId: { type: 'uuid', required: true, reference: { table: 'hr_hr_letter_types', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    languageCode: { type: 'string', length: 10, default: 'en_US' },
    isBilingual: { type: 'boolean', default: false },
    secondaryLanguageCode: { type: 'string', length: 10 },

    // ─── Body ──────────────────────────────────────────────────────
    subjectLine: { type: 'string', length: 300 },
    bodyMarkdown: { type: 'text' },
    bodyHtml: { type: 'text' },
    bodyPlain: { type: 'text' },

    // ─── Merge fields the template expects ────────────────────────
    mergeFieldsSchema: { type: 'jsonb' },
    requiredMergeFields: { type: 'jsonb' },

    // ─── Addressing ────────────────────────────────────────────────
    defaultAddressee: {
      type: 'enum',
      enumName: 'hr_letter_template_addressee_enum',
      enum: ['to_whom_it_may_concern', 'bank', 'embassy', 'landlord', 'school_university', 'hospital', 'government_authority', 'immigration_office', 'consulate', 'insurance_provider', 'court', 'employer_new', 'client_partner', 'utility_provider', 'custom'],
      default: 'to_whom_it_may_concern',
    },
    salutation: { type: 'string', length: 200 },
    closingSalutation: { type: 'string', length: 200 },
    signatoryRole: {
      type: 'enum',
      enumName: 'hr_letter_template_signatory_enum',
      enum: ['hr_manager', 'hr_director', 'chro', 'country_manager', 'branch_manager', 'ceo', 'md_founder', 'legal_counsel', 'authorised_signatory', 'employee_direct_manager', 'custom'],
    },

    // ─── Styling ───────────────────────────────────────────────────
    letterheadImageUrl: { type: 'string', length: 500 },
    stampImageUrl: { type: 'string', length: 500 },
    signatureImageUrl: { type: 'string', length: 500 },
    fontFamily: { type: 'string', length: 100 },
    fontSizePt: { type: 'integer' },
    pageSize: {
      type: 'enum',
      enumName: 'hr_letter_template_page_size_enum',
      enum: ['a4', 'us_letter', 'us_legal', 'a5', 'a3'],
      default: 'a4',
    },
    marginProfile: {
      type: 'enum',
      enumName: 'hr_letter_template_margin_enum',
      enum: ['default', 'narrow', 'wide', 'legal_document', 'custom'],
      default: 'default',
    },
    includeQrCode: { type: 'boolean', default: true },
    includeVerificationUrl: { type: 'boolean', default: true },
    includeBarcode: { type: 'boolean', default: false },

    // ─── Reference document ────────────────────────────────────────
    exampleDocumentUrl: { type: 'string', length: 500 },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    // ─── Lifecycle ─────────────────────────────────────────────────
    isDefault: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    version: { type: 'integer', default: 1 },
    supersededByTemplateId: { type: 'uuid', reference: { table: 'hr_hr_letter_templates', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    legalReviewedAt: { type: 'datetime' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['letterTypeId'] },
    { columns: ['branchId'] },
    { columns: ['languageCode'] },
    { columns: ['isActive'] },
  ]
}
