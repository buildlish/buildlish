import { BaseModel, Model } from '@buildlish/core'

/**
 * PromotionUse — one row per successful apply. Drives:
 *   • Total `usageCount` rollup on Promotion
 *   • Per-customer `usageLimitPerCustomer` enforcement
 *   • Analytics ("which promo drove most revenue this month")
 *
 * Single source of truth for "did this customer / cart already
 * use this code". Re-applying is idempotent because the cart-id
 * unique index prevents double-use.
 */
@Model({
  tableName: 'commerce_promotion_uses',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class PromotionUse extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    promotionId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_promotions', onDelete: 'CASCADE' },
    },
    promotionCode: { type: 'string', length: 60 },

    cartId: { type: 'uuid' },
    salesOrderId: { type: 'uuid' },
    customerId: { type: 'uuid' },
    customerEmail: { type: 'string', length: 250 },

    /** What the promotion contributed in $/SAR. */
    discountAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['promotionId'] },
    { columns: ['cartId', 'promotionId'], unique: true },
    { columns: ['customerId'] },
    { columns: ['customerEmail'] },
  ]
}
