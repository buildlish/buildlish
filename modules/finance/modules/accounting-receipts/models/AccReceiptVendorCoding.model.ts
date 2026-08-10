import { BaseModel, Model } from '@buildlish/core'

/**
 * AccReceiptVendorCoding — per-vendor learned coding cache. When a
 * reviewer accepts a coding proposal ("Starbucks in Riyadh always →
 * account: Meals & Entertainment, cost center: Sales, tax code:
 * KSA-STD, project: none"), the outcome is condensed into this row so
 * subsequent Starbucks receipts auto-code with the pattern.
 *
 * Thin cache — the authoritative record is on `ai_memories`. This
 * table is for fast O(1) lookup during receipt processing and for
 * accountant-facing configuration ("show me all learned vendor
 * codings, let me edit one").
 */
@Model({
  tableName: 'acc_receipt_vendor_codings',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Per-vendor learned coding cache — fast lookup index over ai_memories for receipt processing.',
    module: 'accounting-receipts',
    nameField: 'vendorSignature',
    summaryFields: ['vendorSignature', 'suggestedAccountId', 'confirmationsCount', 'confidence', 'isActive'],
  },
})
export class AccReceiptVendorCoding extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Vendor identity keys — any / all of these can be used during lookup. */
    vendorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    vendorSignature: { type: 'string', required: true, length: 300, help: 'Normalised merchant name / tax number / IBAN token used for O(1) lookup during extraction.' },
    vendorSignatureHash: { type: 'string', length: 128 },
    vendorNamePattern: { type: 'string', length: 300 },
    vendorTaxNumberPattern: { type: 'string', length: 200 },
    vendorMccCode: { type: 'string', length: 10 },
    vendorCountry: { type: 'string', length: 2 },

    /** What the human confirmed the coding should be. */
    suggestedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    suggestedTaxCodeId: { type: 'uuid', reference: { table: 'acc_tax_codes', field: 'id', onDelete: 'SET NULL' } },
    suggestedProjectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    suggestedCostCenterId: { type: 'uuid', reference: { table: 'acc_cost_centers', field: 'id', onDelete: 'SET NULL' } },
    suggestedDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    suggestedDimensionsJson: { type: 'jsonb' },
    suggestedBillableToClient: { type: 'boolean' },
    suggestedIsReimbursable: { type: 'boolean' },
    suggestedNotesTemplate: { type: 'string', length: 500 },

    /** Split codings — when the vendor's receipts should be split across accounts by category. */
    splitByCategoryRulesJson: { type: 'jsonb' },
    splitByLineHintPatternsJson: { type: 'jsonb' },

    /** Scope. */
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    bookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'CASCADE' } },
    submittedByEmployeeIdScope: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' }, help: 'Optional: this coding only applies when this employee submits (e.g. a specific traveller\'s per-diem pattern).' },

    /** Learning statistics. */
    firstConfirmedAt: { type: 'datetime' },
    lastConfirmedAt: { type: 'datetime' },
    confirmationsCount: { type: 'integer', default: 1 },
    contradictionsCount: { type: 'integer', default: 0 },
    consecutiveConfirmationsSinceLastContradiction: { type: 'integer', default: 0 },
    lastAppliedAt: { type: 'datetime' },
    timesAppliedTotal: { type: 'integer', default: 0 },
    confidence: { type: 'decimal', precision: 4, scale: 3, default: 0.5 },

    autoApplyEnabled: { type: 'boolean', default: true },
    autoApplyMinConfidence: { type: 'decimal', precision: 4, scale: 3, default: 0.92 },
    autoApplyMaxAmount: { type: 'decimal', precision: 18, scale: 4 },

    /** Provenance — seed and the running memory. */
    seedSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    seedAppliedActionId: { type: 'uuid', reference: { table: 'acc_copilot_applied_actions', field: 'id', onDelete: 'SET NULL' } },
    aiMemoryId: { type: 'uuid', reference: { table: 'ai_memories', field: 'id', onDelete: 'SET NULL' } },

    validFrom: { type: 'date' },
    validTo: { type: 'date' },
    isActive: { type: 'boolean', default: true },
    isSystemDerived: { type: 'boolean', default: true },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['vendorSignatureHash'] },
    { columns: ['vendorContactId', 'isActive'] },
    { columns: ['companyId', 'bookId', 'isActive'] },
    { columns: ['suggestedAccountId'] },
    { columns: ['aiMemoryId'] },
    { columns: ['confidence'] },
  ]
}
