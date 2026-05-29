import { BaseModel, Model } from '@buildlish/core'

/**
 * StatisticalSeries — a materialised time-series of a Statistical
 * Account for fast charting and KPI cards. One row per (account ×
 * dimension slice × period). Recomputed from StatisticalEntry rows on
 * a schedule or on demand.
 */
@Model({
  tableName: 'acc_statistical_series',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class StatisticalSeries extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    accountId: { type: 'uuid', required: true, reference: { table: 'acc_statistical_accounts', field: 'id', onDelete: 'CASCADE' } },
    bucketKind: {
      type: 'enum',
      enumName: 'acc_statistical_series_bucket_enum',
      enum: ['daily', 'weekly', 'monthly', 'quarterly', 'annual', 'rolling_12m', 'rolling_30d'],
      required: true,
      default: 'monthly',
    },
    bucketStartDate: { type: 'date', required: true },
    bucketEndDate: { type: 'date', required: true },

    // ─── Dimension slice (null = "all") ────────────────────────────
    sliceDimension: { type: 'string', length: 60 },                              // e.g. 'departmentId'
    sliceValueId: { type: 'uuid' },                                              // the actual department id

    // ─── Aggregates ────────────────────────────────────────────────
    value: { type: 'decimal', precision: 24, scale: 6 },
    valueOpening: { type: 'decimal', precision: 24, scale: 6 },
    valueClosing: { type: 'decimal', precision: 24, scale: 6 },
    valueMin: { type: 'decimal', precision: 24, scale: 6 },
    valueMax: { type: 'decimal', precision: 24, scale: 6 },
    valueAvg: { type: 'decimal', precision: 24, scale: 6 },
    sampleCount: { type: 'integer' },

    // ─── Variance vs target ────────────────────────────────────────
    targetValue: { type: 'decimal', precision: 24, scale: 6 },
    variance: { type: 'decimal', precision: 24, scale: 6 },
    variancePct: { type: 'decimal', precision: 9, scale: 4 },

    // ─── Period-over-period ────────────────────────────────────────
    priorPeriodValue: { type: 'decimal', precision: 24, scale: 6 },
    priorYearValue: { type: 'decimal', precision: 24, scale: 6 },
    yoyGrowthPct: { type: 'decimal', precision: 9, scale: 4 },

    lastRecomputedAt: { type: 'datetime' },
    isStale: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['accountId', 'bucketKind', 'bucketStartDate'] },
    { columns: ['accountId', 'sliceDimension', 'sliceValueId', 'bucketStartDate'] },
    { columns: ['isStale'] },
  ]
}
