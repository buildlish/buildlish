import { BaseModel, Model } from '@buildlish/core'

/**
 * Expense line — one receipt / one charge. Carries the OCR fields,
 * mileage components, FX detail, policy-violation flag, billability,
 * and the per-line approval/reimbursement amounts. Tax is stored at the
 * line so a single report can mix tax treatments cleanly.
 */
@Model({
  tableName: 'hr_expense_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    reportId: { type: 'uuid', required: true, reference: { table: 'hr_expense_reports', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    categoryId: { type: 'uuid', reference: { table: 'hr_expense_categories', field: 'id', onDelete: 'SET NULL' } },
    policyId: { type: 'uuid', reference: { table: 'hr_expense_policies', field: 'id', onDelete: 'SET NULL' } },

    expenseDate: { type: 'date', required: true },
    sequence: { type: 'integer', default: 10 },

    description: { type: 'string', length: 500 },
    merchantName: { type: 'string', length: 200 },
    location: { type: 'string', length: 200 },
    attendees: { type: 'jsonb' },
    attendeeCount: { type: 'integer' },

    amount: { type: 'decimal', precision: 18, scale: 2, required: true },
    taxAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    tipAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    netAmount: { type: 'decimal', precision: 18, scale: 2 },

    quantity: { type: 'decimal', precision: 18, scale: 4 },
    unitPrice: { type: 'decimal', precision: 18, scale: 4 },
    distanceKm: { type: 'decimal', precision: 18, scale: 2 },
    mileageRate: { type: 'decimal', precision: 18, scale: 4 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    exchangeRate: { type: 'decimal', precision: 18, scale: 6 },
    baseAmount: { type: 'decimal', precision: 18, scale: 2 },
    baseCurrencyCode: { type: 'string', length: 10 },

    paymentMethod: {
      type: 'enum',
      enumName: 'hr_expense_line_payment_method_enum',
      enum: ['out_of_pocket', 'corporate_card', 'cash_advance', 'company_paid', 'mileage', 'per_diem'],
      default: 'out_of_pocket',
    },
    isReimbursable: { type: 'boolean', default: true },
    isBillableToClient: { type: 'boolean', default: false },
    isPerDiem: { type: 'boolean', default: false },

    receiptUrl: { type: 'string', length: 500 },
    receiptStatus: {
      type: 'enum',
      enumName: 'hr_expense_line_receipt_status_enum',
      enum: ['none', 'attached', 'missing', 'illegible', 'pending_ocr', 'verified'],
      default: 'none',
    },
    receiptOcrConfidence: { type: 'decimal', precision: 5, scale: 2 },
    receiptOcrData: { type: 'jsonb' },

    projectCode: { type: 'string', length: 100 },
    clientCode: { type: 'string', length: 100 },
    costCenterCode: { type: 'string', length: 60 },
    glAccountCode: { type: 'string', length: 60 },
    taxCode: { type: 'string', length: 60 },

    policyViolation: { type: 'boolean', default: false },
    policyViolationReason: { type: 'string', length: 300 },
    overrideApprovedBy: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    approvedAmount: { type: 'decimal', precision: 18, scale: 2 },
    approverComment: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_expense_line_state_enum',
      enum: ['draft', 'submitted', 'flagged', 'approved', 'rejected'],
      default: 'draft',
    },
    tags: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['reportId', 'sequence'] },
    { columns: ['employeeId', 'expenseDate'] },
    { columns: ['categoryId'] },
    { columns: ['receiptStatus'] },
    { columns: ['policyViolation'] },
  ]
}
