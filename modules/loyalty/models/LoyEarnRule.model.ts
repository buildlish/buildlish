import { BaseModel, Model } from '@buildlish/core'

/**
 * LoyEarnRule — declarative recipe for how points get issued. Tied to
 * an action ("place order", "leave review", "complete profile",
 * "celebrate birthday") and parameterised with conditions and the
 * reward formula.
 */
@Model({ tableName: 'loy_earn_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyEarnRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    actionKind: {
      type: 'enum', enumName: 'loy_earn_rule_action_kind_enum',
      enum: [
        'place_order', 'place_first_order', 'spend_threshold',
        'enroll_in_program', 'complete_profile', 'verify_email', 'verify_phone',
        'birthday', 'anniversary',
        'leave_product_review', 'leave_store_review', 'upload_photo_review', 'survey_completion',
        'social_share', 'social_follow', 'newsletter_signup', 'app_install',
        'attend_event', 'attend_workshop',
        'subscribe_to_plan', 'renew_subscription',
        'refer_friend', 'referral_first_purchase',
        'redeem_no_points', 'visit_store', 'check_in_pos',
        'custom_event',
      ],
      required: true, default: 'place_order',
    },
    pointsAwarded: { type: 'decimal', precision: 18, scale: 4 },
    pointsPerCurrencyUnit: { type: 'decimal', precision: 12, scale: 4 },
    multiplier: { type: 'decimal', precision: 5, scale: 2, default: 1 },
    minOrderAmount: { type: 'decimal', precision: 18, scale: 4 },
    maxPointsPerEvent: { type: 'decimal', precision: 18, scale: 4 },
    appliesToTierIdsJson: { type: 'jsonb' },
    appliesToProductIdsJson: { type: 'jsonb' },
    appliesToCategoryIdsJson: { type: 'jsonb' },
    excludesProductIdsJson: { type: 'jsonb' },
    eligibilityRulesJson: { type: 'jsonb' },
    customEventName: { type: 'string', length: 200 },
    startsAt: { type: 'datetime' },
    endsAt: { type: 'datetime' },
    maxRedemptionsPerMember: { type: 'integer' },
    maxRedemptionsTotal: { type: 'integer' },
    timesTriggered: { type: 'integer', default: 0 },
    priority: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['programId', 'actionKind'] },
    { columns: ['programId', 'isActive', 'priority'] },
    { columns: ['programId', 'code'], unique: true },
  ]
}
