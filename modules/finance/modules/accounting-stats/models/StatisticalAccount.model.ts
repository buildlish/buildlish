import { BaseModel, Model } from '@buildlish/core'

/**
 * StatisticalAccount — a non-financial "account" in the GL. Captures
 * units of headcount, MRR, ARR, square footage, carbon kg, kWh, NPS,
 * tickets-closed, anything you'd want to chart alongside revenue.
 *
 * Unlike NetSuite (where statistical accounts piggy-back on
 * `account.account.type='statistical'`), we keep these separate so
 * they don't pollute the chart of accounts and can carry their own
 * unit-of-measure and aggregation method.
 *
 * Reports cross-join StatisticalEntry with LedgerEntry on the same
 * dimensions (period, department, project) to compute ratios like
 * "Revenue / Headcount" or "Energy cost / kWh".
 */
@Model({
  tableName: 'acc_statistical_accounts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StatisticalAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    accountKind: {
      type: 'enum',
      enumName: 'acc_statistical_account_kind_enum',
      enum: ['workforce', 'subscription_revenue_metric', 'usage_volume', 'physical_quantity', 'environmental', 'customer_metric', 'operational_kpi', 'risk_metric', 'capacity', 'project_metric', 'other'],
      required: true,
      default: 'operational_kpi',
    },

    valueType: {
      type: 'enum',
      enumName: 'acc_statistical_account_value_type_enum',
      enum: ['integer_count', 'decimal_quantity', 'money_amount', 'duration_seconds', 'percentage', 'ratio'],
      required: true,
      default: 'decimal_quantity',
    },
    unitOfMeasure: { type: 'string', length: 30 },                              // 'people','SAR','m²','kWh','kg_co2','tickets'
    decimalsAllowed: { type: 'integer', default: 2 },

    // ─── Aggregation behaviour ─────────────────────────────────────
    aggregationKind: {
      type: 'enum',
      enumName: 'acc_statistical_account_aggregation_enum',
      enum: ['point_in_time', 'period_average', 'period_sum', 'period_min', 'period_max', 'closing_balance', 'last_value'],
      required: true,
      default: 'point_in_time',
    },
    timeBehavior: {
      type: 'enum',
      enumName: 'acc_statistical_account_time_behavior_enum',
      enum: ['stock', 'flow'],
      required: true,
      default: 'stock',
    },

    // ─── Source & ingest ───────────────────────────────────────────
    sourceModel: { type: 'string', length: 100 },                                // when auto-fed from another model
    sourceField: { type: 'string', length: 100 },
    autoIngestKind: {
      type: 'enum',
      enumName: 'acc_statistical_account_auto_ingest_enum',
      enum: ['none', 'event_subscription', 'cron', 'on_demand', 'webhook', 'computed_from_others'],
      default: 'none',
    },
    computeFormula: { type: 'jsonb' },                                          // for derived metrics (ARPU = MRR/customers)

    // ─── Hierarchy ─────────────────────────────────────────────────
    parentAccountId: { type: 'uuid', reference: { table: 'acc_statistical_accounts', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },

    // ─── Dimensions allowed (which dim FKs the entries can carry) ──
    allowedDimensions: { type: 'jsonb' },                                       // ['departmentId','projectId','productVariantId']

    // ─── Targeting & reporting ─────────────────────────────────────
    isKpi: { type: 'boolean', default: false },
    targetValue: { type: 'decimal', precision: 24, scale: 6 },
    targetCadence: {
      type: 'enum',
      enumName: 'acc_statistical_account_target_cadence_enum',
      enum: ['per_period', 'cumulative', 'rolling_12m'],
      default: 'per_period',
    },
    higherIsBetter: { type: 'boolean', default: true },

    // ─── State ──────────────────────────────────────────────────────
    isActive: { type: 'boolean', default: true, required: true },
    sequence: { type: 'integer', default: 100 },
    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 20 },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['accountKind'] },
    { columns: ['parentAccountId'] },
    { columns: ['isKpi', 'isActive'] },
  ]
}
