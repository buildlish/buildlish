import { BaseModel, Model } from '@buildlish/core'

/**
 * LiquidityForecast — rolling 13-week (or any horizon) cash-flow
 * projection per currency. Built from a deterministic chain of inputs
 * (open invoices + recurring billing + planned PaymentRuns + scheduled
 * debt service + payroll cadence + tax remittances) plus a statistical
 * tail (historical seasonal patterns).
 *
 * `confidenceBands` (jsonb) holds {p10, p50, p90} per period so the
 * treasurer sees a fan-chart, not a single line.
 */
@Model({
  tableName: 'acc_liquidity_forecasts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LiquidityForecast extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', length: 200 },
    forecastKind: {
      type: 'enum',
      enumName: 'acc_liquidity_forecast_kind_enum',
      enum: ['rolling_13w', 'rolling_4w', 'monthly_12m', 'annual_3y', 'ad_hoc_scenario', 'covenant_test'],
      required: true,
      default: 'rolling_13w',
    },

    asOfDate: { type: 'date', required: true },
    horizonStartDate: { type: 'date', required: true },
    horizonEndDate: { type: 'date', required: true },
    bucketKind: {
      type: 'enum',
      enumName: 'acc_liquidity_forecast_bucket_enum',
      enum: ['daily', 'weekly', 'monthly', 'quarterly'],
      required: true,
      default: 'weekly',
    },

    scenarioKind: {
      type: 'enum',
      enumName: 'acc_liquidity_forecast_scenario_enum',
      enum: ['base', 'optimistic', 'pessimistic', 'stress_test', 'covenant_breach_probe'],
      default: 'base',
    },
    baseScenarioForecastId: { type: 'uuid', reference: { table: 'acc_liquidity_forecasts', field: 'id', onDelete: 'SET NULL' } },

    // ─── Scope ─────────────────────────────────────────────────────
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    consolidationGroupId: { type: 'uuid', reference: { table: 'acc_consolidation_groups', field: 'id', onDelete: 'SET NULL' } },
    bankAccountIds: { type: 'jsonb' },                                           // [bank_account ids]
    currencyCodes: { type: 'jsonb' },                                            // ['SAR','USD','EUR']
    reportingCurrencyCode: { type: 'string', length: 3 },

    // ─── Inputs (declarative — engine re-runs if these change) ─────
    inputsConfig: { type: 'jsonb' },
    /**
     * { includeOpenInvoicesAR: true,
     *   includeOpenInvoicesAP: true,
     *   includeRecurringBilling: true,
     *   includePlannedPaymentRuns: true,
     *   includeScheduledDebtService: true,
     *   includePayrollCadence: true,
     *   includeTaxRemittances: true,
     *   includeManualEvents: true,
     *   useHistoricalPatternTail: true,
     *   patternLookbackMonths: 24 }
     */

    // ─── Output ────────────────────────────────────────────────────
    buckets: { type: 'jsonb' },
    /**
     * [{ start, end,
     *    openingBalance, inflowsByKind:{...}, outflowsByKind:{...},
     *    netFlow, closingBalance,
     *    confidenceBand:{p10,p50,p90} }]
     */
    minProjectedBalance: { type: 'decimal', precision: 24, scale: 6 },
    minProjectedBalanceDate: { type: 'date' },
    maxNetOutflowBucket: { type: 'decimal', precision: 24, scale: 6 },
    expectedRunwayDays: { type: 'integer' },

    // ─── Recompute control ─────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_liquidity_forecast_state_enum',
      enum: ['draft', 'computing', 'ready', 'stale', 'failed', 'archived'],
      required: true,
      default: 'draft',
    },
    lastComputedAt: { type: 'datetime' },
    computeDurationMs: { type: 'integer' },
    nextScheduledRunAt: { type: 'datetime' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['forecastKind', 'asOfDate'] },
    { columns: ['scenarioKind'] },
    { columns: ['state'] },
  ]
}
