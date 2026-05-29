import { BaseModel, Model } from '@buildlish/core'

/**
 * Expense policy — per-category caps and approval rules. A policy is
 * scoped by some combination of (category, grade, country, role) and
 * carries the daily/single/monthly limits, alcohol/tip rules and
 * required-document checklist. Policies are evaluated at line save and
 * at submit; violations surface as warnings the approver must resolve.
 */
@Model({
  tableName: 'hr_expense_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpensePolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    categoryId: { type: 'uuid', reference: { table: 'hr_expense_categories', field: 'id', onDelete: 'CASCADE' } },
    payGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    city: { type: 'string', length: 100 },

    perTransactionLimit: { type: 'decimal', precision: 18, scale: 2 },
    dailyLimit: { type: 'decimal', precision: 18, scale: 2 },
    monthlyLimit: { type: 'decimal', precision: 18, scale: 2 },
    yearlyLimit: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    receiptRequired: { type: 'boolean', default: true },
    receiptRequiredAbove: { type: 'decimal', precision: 18, scale: 2 },
    alcoholAllowed: { type: 'boolean', default: false },
    tipPercentMax: { type: 'decimal', precision: 5, scale: 2 },
    requireProjectCode: { type: 'boolean', default: false },
    requireClientCode: { type: 'boolean', default: false },
    requireAttendeeList: { type: 'boolean', default: false },

    autoApproveBelowAmount: { type: 'decimal', precision: 18, scale: 2 },
    requiresManagerApproval: { type: 'boolean', default: true },
    requiresFinanceApproval: { type: 'boolean', default: false },
    requiresHrApproval: { type: 'boolean', default: false },

    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['categoryId'] },
    { columns: ['payGradeId'] },
    { columns: ['countryCode'] },
  ]
}
