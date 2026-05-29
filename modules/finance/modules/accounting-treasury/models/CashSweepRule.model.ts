import { BaseModel, Model } from '@buildlish/core'

/**
 * CashSweepRule — declarative rule "when account X balance > Y, sweep
 * the excess to account Z". Runs on schedule or trigger.
 */
@Model({
  tableName: 'acc_cash_sweep_rules',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CashSweepRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    poolId: { type: 'uuid', reference: { table: 'acc_cash_pools', field: 'id', onDelete: 'SET NULL' } },

    sourceBankAccountId: { type: 'uuid', required: true, reference: { table: 'bank_accounts', field: 'id', onDelete: 'CASCADE' } },
    destinationBankAccountId: { type: 'uuid', required: true, reference: { table: 'bank_accounts', field: 'id', onDelete: 'RESTRICT' } },

    sweepKind: {
      type: 'enum',
      enumName: 'acc_cash_sweep_kind_enum',
      enum: ['excess_above_threshold', 'percent_of_balance', 'zero_balance', 'top_up_to_minimum', 'fixed_amount', 'investment_sweep'],
      required: true,
      default: 'excess_above_threshold',
    },
    thresholdAmount: { type: 'decimal', precision: 24, scale: 6 },
    targetAmount: { type: 'decimal', precision: 24, scale: 6 },
    fixedAmount: { type: 'decimal', precision: 24, scale: 6 },
    pctOfBalance: { type: 'decimal', precision: 5, scale: 2 },
    minimumSweep: { type: 'decimal', precision: 24, scale: 6 },                  // don't bother if below this
    currencyCode: { type: 'string', length: 3 },

    cadence: {
      type: 'enum',
      enumName: 'acc_cash_sweep_cadence_enum',
      enum: ['intraday', 'eod', 'on_trigger', 'weekly', 'manual'],
      required: true,
      default: 'eod',
    },
    cronExpression: { type: 'string', length: 100 },
    triggerEvent: { type: 'string', length: 200 },                              // event-bus topic

    requiresApproval: { type: 'boolean', default: false },
    approvalPolicyId: { type: 'uuid', reference: { table: 'acc_approval_policies', field: 'id', onDelete: 'SET NULL' } },

    isActive: { type: 'boolean', default: true, required: true },
    lastRunAt: { type: 'datetime' },
    nextRunAt: { type: 'datetime' },
    timesRun: { type: 'integer', default: 0 },
    totalSweptAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sourceBankAccountId', 'isActive'] },
    { columns: ['nextRunAt', 'isActive'] },
  ]
}
