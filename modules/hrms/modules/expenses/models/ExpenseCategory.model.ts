import { BaseModel, Model } from '@buildlish/core'

/**
 * Expense category — the chart of expense types an employee can claim
 * against (Travel, Meals, Lodging, Supplies…). Carries the default
 * GL account and tax treatment so line items only need to reference
 * the category for posting to be unambiguous.
 */
@Model({
  tableName: 'hr_expense_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    parentId: { type: 'uuid', reference: { table: 'hr_expense_categories', field: 'id', onDelete: 'SET NULL' } },
    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },

    expenseKind: {
      type: 'enum',
      enumName: 'hr_expense_category_kind_enum',
      enum: ['travel', 'meals', 'lodging', 'transport', 'supplies', 'subscriptions', 'training', 'communication', 'entertainment', 'medical', 'misc'],
      default: 'misc',
    },

    requiresReceipt: { type: 'boolean', default: true },
    receiptRequiredAbove: { type: 'decimal', precision: 18, scale: 2 },
    isReimbursable: { type: 'boolean', default: true },
    isBillableToClient: { type: 'boolean', default: false },
    isTaxableBenefit: { type: 'boolean', default: false },
    isPerDiem: { type: 'boolean', default: false },

    perDiemAmount: { type: 'decimal', precision: 18, scale: 2 },
    perDiemCurrencyCode: { type: 'string', length: 10 },

    glAccountCode: { type: 'string', length: 60 },
    taxCode: { type: 'string', length: 60 },
    costCenterCode: { type: 'string', length: 60 },

    defaultPolicyId: { type: 'uuid', reference: { table: 'hr_expense_policies', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    tags: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['expenseKind'] },
  ]
}
