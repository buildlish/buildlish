import { BaseModel, Model } from '@buildlish/core'

/**
 * CommissionTier — bracket rows for tiered plans: "0–100k → 5%,
 * 100k–500k → 8%, >500k → 12%, accelerated to 15% if quota hit".
 *
 * For `planKind='tiered_revenue'` the bracket is on the calculation
 * basis amount; for `tiered_quota` it's on % of quota achieved.
 */
@Model({
  tableName: 'ops_commission_tiers',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CommissionTier extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: { type: 'uuid', required: true, reference: { table: 'ops_commission_plans', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true },
    label: { type: 'string', length: 100 },                                     // 'Bronze','Silver','Accelerator'

    tierKind: {
      type: 'enum',
      enumName: 'ops_commission_tier_kind_enum',
      enum: ['revenue_bracket', 'quota_pct_bracket', 'unit_count_bracket', 'gp_pct_bracket', 'time_window', 'milestone_step'],
      required: true,
      default: 'revenue_bracket',
    },

    lowerBound: { type: 'decimal', precision: 24, scale: 6 },                    // exclusive (>)
    upperBound: { type: 'decimal', precision: 24, scale: 6 },                    // inclusive (<=); null = infinity

    // ─── Reward in this tier ──────────────────────────────────────
    rewardKind: {
      type: 'enum',
      enumName: 'ops_commission_tier_reward_kind_enum',
      enum: ['percent_of_basis', 'flat_per_unit', 'flat_amount', 'accelerator_multiplier', 'spiff_bonus'],
      required: true,
      default: 'percent_of_basis',
    },
    percent: { type: 'decimal', precision: 9, scale: 4 },
    flatPerUnit: { type: 'decimal', precision: 18, scale: 6 },
    flatAmount: { type: 'decimal', precision: 24, scale: 6 },
    acceleratorMultiplier: { type: 'decimal', precision: 9, scale: 4 },         // e.g. 1.5x base rate

    // ─── Behaviour ────────────────────────────────────────────────
    isAdditiveOverPriorTier: { type: 'boolean', default: true },                // true=stacked, false=replaces

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['planId', 'sequence'] },
    { columns: ['planId', 'tierKind'] },
  ]
}
