import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpenseCard — a corporate/company card issued to an employee.
 * Transactions on the card sync in as ExpenseCardTxn rows; employees
 * attach receipts and pull them into ExpenseClaims.
 */
@Model({
  tableName: 'acc_expense_cards',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseCard extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    cardKind: {
      type: 'enum',
      enumName: 'acc_expense_card_kind_enum',
      enum: ['physical', 'virtual', 'single_use', 'fuel_only', 'travel_only'],
      required: true,
      default: 'physical',
    },
    provider: {
      type: 'enum',
      enumName: 'acc_expense_card_provider_enum',
      enum: ['stripe_issuing', 'brex', 'ramp', 'mercury', 'pleo', 'spendesk', 'soldo', 'visa_corp', 'mastercard_corp', 'bank_issued', 'other'],
      default: 'bank_issued',
    },

    holderUserId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' } },
    holderEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    last4: { type: 'string', length: 4 },
    expiryMonth: { type: 'integer' },
    expiryYear: { type: 'integer' },
    providerCardId: { type: 'string', length: 200 },
    networkToken: { type: 'string', length: 100 },

    currencyCode: { type: 'string', length: 3 },
    spendingLimit: { type: 'decimal', precision: 24, scale: 6 },
    spendingLimitPeriod: {
      type: 'enum',
      enumName: 'acc_expense_card_limit_period_enum',
      enum: ['per_txn', 'daily', 'weekly', 'monthly', 'all_time'],
      default: 'monthly',
    },
    allowedMccCodes: { type: 'jsonb' },                                                            // merchant category codes
    blockedMccCodes: { type: 'jsonb' },
    allowedCountryCodes: { type: 'jsonb' },

    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },             // settlement account
    defaultExpensePolicyId: { type: 'uuid', reference: { table: 'acc_expense_policies', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'acc_expense_card_state_enum',
      enum: ['issued', 'active', 'frozen', 'lost', 'stolen', 'expired', 'cancelled'],
      required: true,
      default: 'issued',
    },
    issuedAt: { type: 'datetime' },
    activatedAt: { type: 'datetime' },
    frozenAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['holderUserId', 'state'] },
    { columns: ['providerCardId'] },
    { columns: ['state'] },
  ]
}
