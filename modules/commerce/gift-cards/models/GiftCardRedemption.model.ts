import { BaseModel, Model } from '@buildlish/core'

/**
 * GiftCardRedemption — one debit against a gift card.
 *
 * Append-only log: we never modify these rows, only insert.
 * That's the safe audit pattern for any balance-bearing record
 * (matches how accounting handles journal entries).
 *
 * Sum of redemptions for a given card must equal
 * (originAmount - remainingAmount). The engine refuses any
 * redemption that would take remainingAmount negative.
 */
@Model({
  tableName: 'commerce_gift_card_redemptions',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class GiftCardRedemption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    giftCardId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_gift_cards', onDelete: 'CASCADE' },
    },

    /** Which cart / order consumed it. */
    cartId: { type: 'uuid' },
    salesOrderId: { type: 'uuid' },

    amount: { type: 'decimal', precision: 14, scale: 2, required: true },
    currency: { type: 'string', length: 8, required: true },

    /** Balance AFTER this redemption — denormalised for reporting. */
    remainingAfter: { type: 'decimal', precision: 14, scale: 2 },

    /** Who triggered the redemption — `customer` (storefront) or
     *  `staff` (POS). */
    actorRef: { type: 'string', length: 100 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['giftCardId'] },
    { columns: ['cartId'] },
    { columns: ['salesOrderId'] },
  ]
}
