import { BaseModel, Model } from '@buildlish/core'

/**
 * Account Type — the engine-level classification of a CoA account.
 * Reports (BS, P&L, CF) compose statements by summing accounts of
 * specific types. The `nature` column controls debit/credit sign.
 */
@Model({
  tableName: 'acc_account_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class AccountType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 40, unique: true },

    nature: {
      type: 'enum',
      enumName: 'acc_account_nature_enum',
      enum: ['debit', 'credit'],                       // normal balance side
      required: true,
    },

    category: {
      type: 'enum',
      enumName: 'acc_account_category_enum',
      enum: [
        'asset_current', 'asset_fixed', 'asset_inventory', 'asset_receivable', 'asset_prepayment', 'asset_other',
        'liability_current', 'liability_long_term', 'liability_payable', 'liability_tax', 'liability_other',
        'equity',
        'income', 'income_other',
        'expense', 'expense_cogs', 'expense_depreciation', 'expense_tax', 'expense_other',
        'off_balance',
      ],
      required: true,
    },

    // Statement membership (for report composition)
    inBalanceSheet: { type: 'boolean', default: true },
    inIncomeStatement: { type: 'boolean', default: false },
    inCashFlow: { type: 'boolean', default: false },

    description: { type: 'text' },
    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
  ]
}
