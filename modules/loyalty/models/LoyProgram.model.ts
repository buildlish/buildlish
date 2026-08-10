import { BaseModel, Model } from '@buildlish/core'

/**
 * LoyProgram — top-level loyalty configuration. One program per brand /
 * region / channel. Defines currency-to-points conversion, expiry,
 * cashback rate, eligibility, and tier ladder shape.
 */
@Model({ tableName: 'loy_programs', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyProgram extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    programKind: {
      type: 'enum', enumName: 'loy_program_kind_enum',
      enum: ['points', 'cashback', 'tiered_status', 'punch_card', 'mission_based', 'subscription_rewards', 'referral', 'hybrid'],
      required: true, default: 'points',
    },
    state: {
      type: 'enum', enumName: 'loy_program_state_enum',
      enum: ['draft', 'active', 'paused', 'sunset_announced', 'closed', 'archived'],
      required: true, default: 'draft',
    },
    salesChannelId: { type: 'uuid', reference: { table: 'commerce_sales_channels', field: 'id', onDelete: 'SET NULL' } },
    posChannelId: { type: 'uuid', reference: { table: 'pos_channels', field: 'id', onDelete: 'SET NULL' } },
    pointsName: { type: 'string', length: 60, default: 'points' },
    pointsNamePlural: { type: 'string', length: 60 },
    pointsSymbol: { type: 'string', length: 10 },
    pointsPerCurrencyUnit: { type: 'decimal', precision: 12, scale: 4, default: 1 },
    pointsValueInCurrency: { type: 'decimal', precision: 12, scale: 6, default: 0.01 },
    currencyCode: { type: 'string', length: 3 },
    cashbackPct: { type: 'decimal', precision: 5, scale: 2 },
    pointsExpiryMonths: { type: 'integer' },
    inactivityForfeitureMonths: { type: 'integer' },
    minimumOrderToEarn: { type: 'decimal', precision: 18, scale: 4 },
    enrollmentMode: {
      type: 'enum', enumName: 'loy_program_enrollment_mode_enum',
      enum: ['automatic', 'opt_in', 'invitation_only', 'paid_membership'],
      default: 'opt_in',
    },
    requiresEmailVerification: { type: 'boolean', default: true },
    requiresMobileVerification: { type: 'boolean', default: false },
    enrollmentFeeAmount: { type: 'decimal', precision: 18, scale: 4 },
    welcomeBonusPoints: { type: 'integer', default: 0 },
    birthdayBonusPoints: { type: 'integer', default: 0 },
    referralBonusPoints: { type: 'integer', default: 0 },
    refereeBonusPoints: { type: 'integer', default: 0 },
    publicLandingSlug: { type: 'string', length: 200, unique: true },
    publicLandingUrl: { type: 'string', length: 1000 },
    termsAndConditionsUrl: { type: 'string', length: 1000 },
    brandingThemeJson: { type: 'jsonb' },
    membersCount: { type: 'integer', default: 0 },
    pointsIssuedTotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    pointsRedeemedTotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    pointsOutstandingTotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    liabilityAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    startsAt: { type: 'datetime' },
    endsAt: { type: 'datetime' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicLandingSlug'], unique: true },
    { columns: ['state', 'isActive'] },
  ]
}
