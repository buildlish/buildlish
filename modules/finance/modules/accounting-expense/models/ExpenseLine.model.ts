import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpenseLine — one item on a claim. Each line has its own category,
 * receipt, policy assessment, and posting target.
 */
@Model({
  tableName: 'acc_expense_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    claimId: { type: 'uuid', required: true, reference: { table: 'acc_expense_claims', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    expenseDate: { type: 'date', required: true },
    description: { type: 'string', length: 500 },
    merchantName: { type: 'string', length: 200 },

    policyId: { type: 'uuid', reference: { table: 'acc_expense_policies', field: 'id', onDelete: 'SET NULL' } },
    expenseCategory: {
      type: 'enum',
      enumName: 'acc_expense_category_enum',
      enum: ['meals', 'lodging', 'air_travel', 'ground_travel', 'mileage', 'per_diem', 'entertainment', 'office_supplies', 'communications', 'training', 'subscriptions', 'fees', 'gift', 'other'],
      required: true,
    },

    paymentMethod: {
      type: 'enum',
      enumName: 'acc_expense_line_payment_method_enum',
      enum: ['cash_personal', 'card_personal', 'card_corporate', 'cash_advance', 'card_virtual'],
      required: true,
      default: 'cash_personal',
    },
    cardTxnId: { type: 'uuid', reference: { table: 'acc_expense_card_txns', field: 'id', onDelete: 'SET NULL' } },

    // ─── Money ──────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3, required: true },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },
    amountCompany: { type: 'decimal', precision: 24, scale: 6 },
    taxAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    taxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },
    taxReclaimable: { type: 'boolean', default: true },                                            // input VAT can be reclaimed?
    tipAmount: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Mileage ───────────────────────────────────────────────────
    mileageKm: { type: 'decimal', precision: 12, scale: 3 },
    mileageRatePerKm: { type: 'decimal', precision: 18, scale: 6 },
    mileageFromLocation: { type: 'string', length: 200 },
    mileageToLocation: { type: 'string', length: 200 },

    // ─── Meals / entertainment ─────────────────────────────────────
    attendeesCount: { type: 'integer' },
    attendees: { type: 'jsonb' },                                                                    // [{name, company, role}]

    // ─── Substantiation ────────────────────────────────────────────
    receiptDocumentId: { type: 'uuid', reference: { table: 'doc_documents', field: 'id', onDelete: 'SET NULL' } },
    hasReceipt: { type: 'boolean', default: false },
    receiptRequiredFlag: { type: 'boolean', default: false },                                       // policy demanded but missing
    businessPurpose: { type: 'string', length: 500 },

    // ─── Policy violations ─────────────────────────────────────────
    policyFlags: { type: 'jsonb' },                                                                  // [{rule, severity, message, autoBlocked}]
    isPolicyViolation: { type: 'boolean', default: false },
    violationOverrideJustification: { type: 'text' },
    violationOverrideApproverUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Posting target ────────────────────────────────────────────
    expenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalLineId: { type: 'uuid', reference: { table: 'acc_journal_lines', field: 'id', onDelete: 'SET NULL' } },

    // ─── Reimbursability ───────────────────────────────────────────
    isReimbursable: { type: 'boolean', default: true },
    reimbursableAmount: { type: 'decimal', precision: 24, scale: 6 },                                // can be < amount due to caps

    // ─── Multi-dim ──────────────────────────────────────────────────
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    customerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    isBillableToCustomer: { type: 'boolean', default: false },
    markupPct: { type: 'decimal', precision: 9, scale: 4 },
    customDims: { type: 'jsonb' },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['claimId', 'sequence'] },
    { columns: ['expenseDate'] },
    { columns: ['expenseCategory'] },
    { columns: ['cardTxnId'] },
    { columns: ['isPolicyViolation'] },
    { columns: ['customerId', 'isBillableToCustomer'] },
  ]
}
