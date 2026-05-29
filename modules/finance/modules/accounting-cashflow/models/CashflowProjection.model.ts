import { BaseModel, Model } from '@buildlish/core'

/**
 * CashflowProjection — one bucket (day/week/month) within a forecast,
 * holding opening balance, inflow, outflow, closing balance, and a
 * breakdown by category. The bucket rows drive the chart and the
 * "what's making us run dry in week 7?" drill-down.
 */
@Model({
  tableName: 'acc_cashflow_projections',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class CashflowProjection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    forecastId: { type: 'uuid', required: true, reference: { table: 'acc_cashflow_forecasts', field: 'id', onDelete: 'CASCADE' } },

    bucketStartDate: { type: 'date', required: true },
    bucketEndDate: { type: 'date', required: true },
    bucketLabel: { type: 'string', length: 60 },                                                        // 'Wk 1','2026-04','Q2'
    sequence: { type: 'integer', required: true },

    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },               // null = consolidated

    currencyCode: { type: 'string', length: 3 },

    openingBalance: { type: 'decimal', precision: 24, scale: 6 },
    closingBalance: { type: 'decimal', precision: 24, scale: 6 },
    inflow: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    outflow: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    netChange: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Breakdown ─────────────────────────────────────────────────
    inflowByCategory: { type: 'jsonb' },                                                                // {revenue: 8000, refunds: 50, …}
    outflowByCategory: { type: 'jsonb' },                                                                // {payroll: 12000, rent: 2500, …}
    signalIds: { type: 'jsonb' },                                                                        // [CashflowSignal ids contributing]

    // ─── Confidence ────────────────────────────────────────────────
    confidenceLowAmount: { type: 'decimal', precision: 24, scale: 6 },                                  // p10
    confidenceMidAmount: { type: 'decimal', precision: 24, scale: 6 },                                  // p50
    confidenceHighAmount: { type: 'decimal', precision: 24, scale: 6 },                                 // p90

    // ─── Flags ─────────────────────────────────────────────────────
    isBelowZero: { type: 'boolean', default: false },
    isBelowMinimumPolicy: { type: 'boolean', default: false },                                           // covenant / treasury policy breach
    crossesZeroInThisBucket: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['forecastId', 'sequence'] },
    { columns: ['bucketStartDate'] },
    { columns: ['bankAccountId', 'bucketStartDate'] },
    { columns: ['isBelowZero'] },
  ]
}
