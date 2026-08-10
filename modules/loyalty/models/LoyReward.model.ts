import { BaseModel, Model } from '@buildlish/core'

/**
 * LoyReward — item in the rewards catalog. Free product, free shipping,
 * percent-off voucher, fixed-amount voucher, BOGO, donation,
 * experience, partner perk. Drives the redemption flow.
 */
@Model({ tableName: 'loy_rewards', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LoyReward extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    programId: { type: 'uuid', required: true, reference: { table: 'loy_programs', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    rewardKind: {
      type: 'enum', enumName: 'loy_reward_kind_enum',
      enum: ['free_product', 'percent_discount', 'fixed_discount', 'free_shipping', 'bogo', 'gift_card', 'experience', 'event_ticket', 'donation_to_charity', 'partner_voucher', 'physical_merch', 'tier_upgrade', 'birthday_perk', 'mystery_box'],
      required: true, default: 'percent_discount',
    },
    pointsCost: { type: 'decimal', required: true, precision: 18, scale: 4 },
    cashTopUpAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    discountValue: { type: 'decimal', precision: 18, scale: 4 },
    discountAppliesTo: {
      type: 'enum', enumName: 'loy_reward_discount_applies_to_enum',
      enum: ['order_total', 'product', 'shipping', 'category', 'cheapest_item', 'most_expensive_item'],
    },
    productId: { type: 'uuid', reference: { table: 'products', field: 'id', onDelete: 'SET NULL' } },
    giftCardId: { type: 'uuid', reference: { table: 'commerce_gift_cards', field: 'id', onDelete: 'SET NULL' } },
    quantityAvailable: { type: 'integer' },
    quantityRedeemed: { type: 'integer', default: 0 },
    maxPerMember: { type: 'integer' },
    eligibleTierIdsJson: { type: 'jsonb' },
    eligibilityRulesJson: { type: 'jsonb' },
    imageUrl: { type: 'string', length: 1000 },
    voucherExpiryDays: { type: 'integer', default: 30 },
    startsAt: { type: 'datetime' },
    endsAt: { type: 'datetime' },
    sequence: { type: 'integer', default: 10 },
    isFeatured: { type: 'boolean', default: false },
    isHidden: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['programId', 'code'], unique: true },
    { columns: ['programId', 'isActive', 'sequence'] },
    { columns: ['rewardKind'] },
  ]
}
