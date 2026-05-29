import { BaseModel, Model } from '@buildlish/core'

/**
 * ConsolidationRun — one execution of the consolidation engine for a
 * group + period. Captures inputs, translation rates used, all
 * eliminations created, and final consolidated metrics.
 */
@Model({
  tableName: 'acc_consolidation_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ConsolidationRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    groupId: { type: 'uuid', required: true, reference: { table: 'acc_consolidation_groups', field: 'id', onDelete: 'RESTRICT' } },

    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },
    periodStartDate: { type: 'date', required: true },
    periodEndDate: { type: 'date', required: true },

    runKind: {
      type: 'enum',
      enumName: 'acc_consolidation_run_kind_enum',
      enum: ['month_end', 'quarter_end', 'year_end', 'ad_hoc', 'reforecast', 'audit'],
      required: true,
      default: 'month_end',
    },

    // ─── Inputs ─────────────────────────────────────────────────────
    membersIncluded: { type: 'jsonb' },                                                           // [memberCompanyIds] effective for the period
    translationRatesSnapshot: { type: 'jsonb' },                                                  // {currencyCode: {average, period_end}}

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_consolidation_run_state_enum',
      enum: ['draft', 'translating', 'eliminating', 'computing', 'ready_for_review', 'reviewed', 'finalized', 'reversed', 'failed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    finalizedAt: { type: 'datetime' },
    finalizedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Aggregates ─────────────────────────────────────────────────
    presentationCurrencyCode: { type: 'string', length: 3 },
    totalGroupRevenue: { type: 'decimal', precision: 24, scale: 6 },
    totalGroupExpenses: { type: 'decimal', precision: 24, scale: 6 },
    totalGroupNetIncome: { type: 'decimal', precision: 24, scale: 6 },
    totalGroupAssets: { type: 'decimal', precision: 24, scale: 6 },
    totalGroupLiabilities: { type: 'decimal', precision: 24, scale: 6 },
    totalGroupEquity: { type: 'decimal', precision: 24, scale: 6 },
    minorityInterestAmount: { type: 'decimal', precision: 24, scale: 6 },
    cumulativeTranslationAdjustment: { type: 'decimal', precision: 24, scale: 6 },

    eliminationsCreated: { type: 'integer', default: 0 },
    intercompanyTxnsMatched: { type: 'integer', default: 0 },
    intercompanyTxnsImbalanced: { type: 'integer', default: 0 },
    exceptionsOpen: { type: 'integer', default: 0 },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['groupId', 'periodEndDate'] },
    { columns: ['state'] },
    { columns: ['periodEndDate'] },
  ]
}
