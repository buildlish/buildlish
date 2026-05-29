import { BaseModel, Model } from '@buildlish/core'

/**
 * CashflowForecast — a named run of the forecast engine over a window
 * and scenario. Captures the aggregate metrics that dashboards show:
 * opening cash, projected ending cash, lowest point in the window,
 * runway months at current burn, scenario delta vs base.
 */
@Model({
  tableName: 'acc_cashflow_forecasts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CashflowForecast extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },

    scenarioId: { type: 'uuid', reference: { table: 'acc_cashflow_scenarios', field: 'id', onDelete: 'SET NULL' } },

    horizonKind: {
      type: 'enum',
      enumName: 'acc_cashflow_forecast_horizon_enum',
      enum: ['13_week', 'rolling_12_month', 'fiscal_year', 'custom'],
      required: true,
      default: '13_week',
    },
    granularity: {
      type: 'enum',
      enumName: 'acc_cashflow_forecast_granularity_enum',
      enum: ['daily', 'weekly', 'monthly', 'quarterly'],
      required: true,
      default: 'weekly',
    },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },

    // ─── Scope ─────────────────────────────────────────────────────
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    bankAccountIds: { type: 'jsonb' },                                                                  // [bank account ids] — null = all
    presentationCurrencyCode: { type: 'string', length: 3 },

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_cashflow_forecast_state_enum',
      enum: ['draft', 'computing', 'ready', 'stale', 'failed', 'archived'],
      required: true,
      default: 'draft',
    },
    computedAt: { type: 'datetime' },
    computeDurationMs: { type: 'integer' },
    nextRefreshAt: { type: 'datetime' },
    refreshIntervalMinutes: { type: 'integer', default: 60 },

    // ─── Aggregates (cached for dashboards) ────────────────────────
    openingCash: { type: 'decimal', precision: 24, scale: 6 },
    projectedClosingCash: { type: 'decimal', precision: 24, scale: 6 },
    netChange: { type: 'decimal', precision: 24, scale: 6 },
    totalInflow: { type: 'decimal', precision: 24, scale: 6 },
    totalOutflow: { type: 'decimal', precision: 24, scale: 6 },

    lowestPointAmount: { type: 'decimal', precision: 24, scale: 6 },
    lowestPointDate: { type: 'date' },
    highestPointAmount: { type: 'decimal', precision: 24, scale: 6 },
    highestPointDate: { type: 'date' },
    crossesZeroAt: { type: 'date' },                                                                    // "you run out of cash on …" (or null)

    // ─── Burn / runway ─────────────────────────────────────────────
    averageMonthlyBurn: { type: 'decimal', precision: 24, scale: 6 },
    medianMonthlyBurn: { type: 'decimal', precision: 24, scale: 6 },
    runwayMonths: { type: 'decimal', precision: 9, scale: 2 },                                          // null = profitable
    runwayDate: { type: 'date' },

    // ─── Comparison vs base scenario ───────────────────────────────
    baseForecastId: { type: 'uuid', reference: { table: 'acc_cashflow_forecasts', field: 'id', onDelete: 'SET NULL' } },
    deltaVsBase: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Inputs snapshot ───────────────────────────────────────────
    signalsConsidered: { type: 'integer', default: 0 },
    signalsHonored: { type: 'integer', default: 0 },
    signalsExcluded: { type: 'integer', default: 0 },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'nextRefreshAt'] },
    { columns: ['startDate', 'endDate'] },
    { columns: ['scenarioId'] },
    { columns: ['companyId'] },
  ]
}
