import { BaseModel, Model } from '@buildlish/core'

/**
 * DepreciationPlan — the *intended* depreciation schedule for an asset.
 * Generates DepreciationStep rows up front; steps post to the GL over time.
 *
 *   - One asset can hold multiple plans simultaneously if you keep
 *     separate books (book vs tax) — set `planScope` accordingly.
 *   - Method is data, not code: `formula` (jsonb) lets the engine
 *     compute steps without hardcoding more enums. Built-in methods
 *     supported via `methodCode`; custom formulas via `formula`.
 *   - When the asset is impaired, partially sold, or revalued, the
 *     plan is *superseded* (not edited); a new plan starts from the
 *     remaining net book value. `supersededByPlanId` chains the history.
 */
@Model({
  tableName: 'acc_depreciation_plans',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DepreciationPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    assetId: { type: 'uuid', required: true, reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'CASCADE' } },
    name: { type: 'string', required: true, length: 200 },
    sequence: { type: 'integer', default: 1 },

    planScope: {
      type: 'enum',
      enumName: 'acc_depreciation_plan_scope_enum',
      enum: ['book', 'tax', 'ifrs', 'gaap', 'management'],
      required: true,
      default: 'book',
    },

    methodCode: {
      type: 'enum',
      enumName: 'acc_depreciation_method_enum',
      enum: ['straight_line', 'declining_balance', 'double_declining', 'sum_of_years_digits', 'units_of_production', 'manual', 'custom_formula'],
      required: true,
      default: 'straight_line',
    },

    // ─── Schedule shape ─────────────────────────────────────────────
    frequency: {
      type: 'enum',
      enumName: 'acc_depreciation_freq_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual'],
      required: true,
      default: 'monthly',
    },
    totalPeriods: { type: 'integer', required: true },                          // e.g. 60 months
    usefulLifeMonths: { type: 'integer' },
    decliningRatePct: { type: 'decimal', precision: 9, scale: 4 },              // for declining-balance
    prorateFirstPeriod: { type: 'boolean', default: true },                     // half-month convention etc.
    convention: {
      type: 'enum',
      enumName: 'acc_depreciation_convention_enum',
      enum: ['full_month', 'half_month', 'mid_month', 'mid_quarter', 'mid_year'],
      default: 'full_month',
    },

    // For units_of_production
    estimatedTotalUnits: { type: 'decimal', precision: 18, scale: 4 },
    unitsRecordedToDate: { type: 'decimal', precision: 18, scale: 4 },

    // For custom_formula — engine evaluates per step
    formula: { type: 'jsonb' },
    /**
     * Example:
     * {
     *   expr: "(base - accumulated) * 0.20",
     *   variables: { base: "asset.depreciableBase", accumulated: "asset.accumulatedDepreciation" }
     * }
     */

    // ─── Start / end ────────────────────────────────────────────────
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },                                                  // computed when steps are generated

    // ─── Posting accounts (override asset-level defaults if set) ────
    expenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    accumulatedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── State / supersession ───────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_depreciation_plan_state_enum',
      enum: ['draft', 'running', 'paused', 'completed', 'superseded', 'cancelled'],
      required: true,
      default: 'draft',
    },
    supersededByPlanId: { type: 'uuid', reference: { table: 'acc_depreciation_plans', field: 'id', onDelete: 'SET NULL' } },
    supersededAt: { type: 'date' },
    supersessionReason: { type: 'string', length: 300 },

    // ─── Telemetry ──────────────────────────────────────────────────
    stepsGenerated: { type: 'integer', default: 0 },
    stepsPosted: { type: 'integer', default: 0 },
    totalDepreciationToDate: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['assetId', 'planScope'] },
    { columns: ['state'] },
    { columns: ['startDate'] },
    { columns: ['supersededByPlanId'] },
  ]
}
