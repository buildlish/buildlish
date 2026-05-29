import { BaseModel, Model } from '@buildlish/core'

/**
 * CashPosition — point-in-time snapshot of available cash per account
 * per currency. Rebuilt on a schedule (intraday cadence configurable)
 * or on-demand when the treasurer opens the dashboard.
 *
 * Better than Kyriba / GTreasury:
 *   - `tier` enum surfaces the structure (operating / reserve /
 *     restricted / earmarked / payroll-only) so dashboards roll-up by
 *     usable liquidity, not just total balance.
 *   - `valueDateAdjustments` separates ledger balance from value-date
 *     available — critical for SWIFT/wire timing.
 */
@Model({
  tableName: 'acc_cash_positions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class CashPosition extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    snapshotAt: { type: 'datetime', required: true },
    asOfDate: { type: 'date', required: true },
    snapshotKind: {
      type: 'enum',
      enumName: 'acc_cash_position_snapshot_kind_enum',
      enum: ['intraday', 'eod', 'projection', 'manual', 'reforecast'],
      required: true,
      default: 'intraday',
    },

    bankAccountId: { type: 'uuid', required: true, reference: { table: 'bank_accounts', field: 'id', onDelete: 'CASCADE' } },
    accountTier: {
      type: 'enum',
      enumName: 'acc_cash_position_tier_enum',
      enum: ['operating', 'reserve', 'restricted', 'earmarked_payroll', 'earmarked_tax', 'escrow', 'investment', 'merchant_settlement'],
      default: 'operating',
    },
    currencyCode: { type: 'string', length: 3, required: true },
    companyCurrencyCode: { type: 'string', length: 3 },
    fxRateToCompanyCurrency: { type: 'decimal', precision: 18, scale: 8 },

    // ─── Balances ──────────────────────────────────────────────────
    ledgerBalance: { type: 'decimal', precision: 24, scale: 6 },
    availableBalance: { type: 'decimal', precision: 24, scale: 6 },
    pendingDebits: { type: 'decimal', precision: 24, scale: 6 },
    pendingCredits: { type: 'decimal', precision: 24, scale: 6 },
    valueDateAdjustments: { type: 'decimal', precision: 24, scale: 6 },
    overdraftLimit: { type: 'decimal', precision: 24, scale: 6 },
    creditLine: { type: 'decimal', precision: 24, scale: 6 },
    usableLiquidity: { type: 'decimal', precision: 24, scale: 6 },

    // Company-currency equivalents
    ledgerBalanceCompany: { type: 'decimal', precision: 24, scale: 6 },
    availableBalanceCompany: { type: 'decimal', precision: 24, scale: 6 },
    usableLiquidityCompany: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Data quality ──────────────────────────────────────────────
    sourceKind: {
      type: 'enum',
      enumName: 'acc_cash_position_source_kind_enum',
      enum: ['bank_feed', 'statement_import', 'manual', 'estimate', 'mixed'],
      default: 'estimate',
    },
    lastConfirmedFromBankAt: { type: 'datetime' },
    confidenceScore: { type: 'decimal', precision: 5, scale: 4 },
    stalenessMinutes: { type: 'integer' },                                      // age of source data

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['snapshotAt'] },
    { columns: ['bankAccountId', 'snapshotAt'] },
    { columns: ['asOfDate', 'currencyCode'] },
    { columns: ['accountTier', 'asOfDate'] },
  ]
}
