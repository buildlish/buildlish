import { BaseModel, Model } from '@buildlish/core'

/**
 * LoyTier — status level inside a program (Bronze / Silver / Gold /
 * Platinum). Carries threshold (lifetime points / annual spend /
 * order count), point multiplier, and the list of perks unlocked.
 */
@Model({ tableName: 'loy_tiers', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyTier extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    rank: { type: 'integer', required: true, default: 1 },
    qualificationKind: {
      type: 'enum', enumName: 'loy_tier_qualification_kind_enum',
      enum: ['lifetime_points', 'lifetime_spend', 'rolling_12m_spend', 'orders_in_period', 'manual', 'paid_upgrade', 'invitation'],
      default: 'lifetime_spend',
    },
    qualificationThreshold: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    qualificationPeriodMonths: { type: 'integer' },
    pointsMultiplier: { type: 'decimal', precision: 5, scale: 2, default: 1 },
    cashbackPct: { type: 'decimal', precision: 5, scale: 2 },
    freeShipping: { type: 'boolean', default: false },
    expeditedSupport: { type: 'boolean', default: false },
    perksJson: { type: 'jsonb' },
    color: { type: 'color' },
    iconName: { type: 'string', length: 80 },
    badgeImageUrl: { type: 'string', length: 1000 },
    isHidden: { type: 'boolean', default: false },
    isDefault: { type: 'boolean', default: false },
  }
  static indexes = [
    { columns: ['programId', 'rank'] },
    { columns: ['programId', 'code'], unique: true },
  ]
}
