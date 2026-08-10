import { BaseModel, Model } from '@buildlish/core'

/**
 * GiftCard — pre-funded balance redeemable on the storefront.
 *
 * Lifecycle: `active` → (partial) `partially_redeemed` → `redeemed`
 * → optionally `expired` (TTL) or `voided` (manager).
 *
 * Code is shopper-facing — 16-character alphanumeric like
 * "GC-XXXXXXXXXXXXX" to be hard to guess. The redemption flow
 * verifies the code, locks the row, debits, then unlocks.
 *
 * `originAmount` stays immutable so we know how much of the
 * original balance has been used. `remainingAmount` updates per
 * redemption.
 */
@Model({
  tableName: 'commerce_gift_cards',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A pre-funded gift card redeemable at checkout.',
    module: 'commerce.gift_cards',
    nameField: 'code',
    summaryFields: ['status', 'remainingAmount', 'currency', 'recipientEmail'],
  },
})
export class GiftCard extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 40, unique: true, required: true },

    /** Original balance — frozen at creation. */
    originAmount: { type: 'decimal', precision: 14, scale: 2, required: true },
    /** What's left. Updated atomically on each redemption. */
    remainingAmount: { type: 'decimal', precision: 14, scale: 2, required: true },
    currency: { type: 'string', length: 8, required: true },

    status: {
      type: 'enum',
      enumName: 'commerce_gift_card_status',
      enum: ['active', 'partially_redeemed', 'redeemed', 'expired', 'voided'],
      default: 'active',
    },

    /** Cards bought online have a purchaser + recipient. Physical
     *  cards sold at POS may have neither. */
    purchaserCustomerId: { type: 'uuid' },
    purchaserCartId: { type: 'uuid' },
    recipientCustomerId: { type: 'uuid' },
    recipientEmail: { type: 'string', length: 250 },
    recipientName: { type: 'string', length: 150 },

    /** Personalised message printed on the digital card. */
    message: { type: 'text' },

    /** Optional auto-send at this datetime (birthday gifts etc.). */
    deliverAt: { type: 'datetime' },
    deliveredAt: { type: 'datetime' },

    /** Card expires after this — null = no expiry. */
    expiresAt: { type: 'datetime' },

    /** Visual design — drives the email + storefront preview. */
    designCode: { type: 'string', length: 50 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['status'] },
    { columns: ['recipientEmail'] },
    { columns: ['purchaserCustomerId'] },
    { columns: ['expiresAt'] },
  ]
}
