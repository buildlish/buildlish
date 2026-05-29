import { BaseModel, Model } from '@buildlish/core'

/**
 * CashPool — a logical group of bank accounts whose balances are
 * managed as one. Supports physical (zero-balance) and notional pools.
 * Used by SweepRules to move money automatically.
 */
@Model({
  tableName: 'acc_cash_pools',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CashPool extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    poolKind: {
      type: 'enum',
      enumName: 'acc_cash_pool_kind_enum',
      enum: ['physical_zero_balance', 'physical_target_balance', 'notional', 'multi_entity', 'multi_currency', 'self_sweep'],
      required: true,
      default: 'physical_zero_balance',
    },

    headerBankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },
    memberBankAccountIds: { type: 'jsonb' },                                     // [bank_account ids]
    currencyCode: { type: 'string', length: 3 },
    isCrossBorder: { type: 'boolean', default: false },

    targetHeaderBalance: { type: 'decimal', precision: 24, scale: 6 },
    targetHeaderBuffer: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Intercompany economics (for multi-entity pools) ───────────
    interestAttributionMethod: {
      type: 'enum',
      enumName: 'acc_cash_pool_interest_method_enum',
      enum: ['none', 'pro_rata_balance', 'time_weighted', 'fixed_split', 'arms_length_rate'],
      default: 'time_weighted',
    },
    armsLengthRatePct: { type: 'decimal', precision: 9, scale: 4 },
    transferPricingRef: { type: 'string', length: 200 },

    state: {
      type: 'enum',
      enumName: 'acc_cash_pool_state_enum',
      enum: ['draft', 'active', 'paused', 'closed'],
      required: true,
      default: 'draft',
    },
    activeSince: { type: 'date' },
    closedAt: { type: 'date' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['headerBankAccountId'] },
  ]
}
