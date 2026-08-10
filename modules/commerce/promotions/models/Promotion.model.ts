import { BaseModel, Model } from '@buildlish/core'

/**
 * Promotion — a discount the merchant runs.
 *
 *   kind:
 *     coupon      — shopper types a code (WELCOME10)
 *     automatic   — applies if rules match without a code
 *     bogo        — buy X get Y
 *     volume      — qty thresholds (5+ = 10% off)
 *     free_shipping — kills shipping line
 *
 *   discount type:
 *     percent     — n% off (resolved against subtotal or matching lines)
 *     fixed       — flat amount off
 *     fixed_price — set the unit price to N (sale price)
 *     free        — set the line to 0
 *
 * Usage caps + customer-level caps protect against abuse. The
 * engine bumps `usageCount` on every successful apply.
 */
@Model({
  tableName: 'commerce_promotions',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A discount rule — coupon / automatic / BOGO / volume / free shipping.',
    module: 'commerce.promotions',
    nameField: 'name',
    summaryFields: ['code', 'kind', 'discountType', 'discountValue', 'isActive'],
  },
})
export class Promotion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 60, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    kind: {
      type: 'enum',
      enumName: 'commerce_promotion_kind',
      enum: ['coupon', 'automatic', 'bogo', 'volume', 'free_shipping'],
      required: true,
    },

    discountType: {
      type: 'enum',
      enumName: 'commerce_promotion_discount_type',
      enum: ['percent', 'fixed', 'fixed_price', 'free', 'shipping'],
      required: true,
    },
    /** % as 0.10 for 10%; fixed as currency amount. */
    discountValue: { type: 'decimal', precision: 14, scale: 4, default: 0 },

    /** Whether the discount applies before or after tax. */
    applyOnTax: { type: 'boolean', default: false },

    /** Stops more promotions stacking after this one wins. */
    exclusive: { type: 'boolean', default: false },

    /** Window — promotion only applies in this date range. */
    startsAt: { type: 'datetime' },
    endsAt: { type: 'datetime' },

    /** Usage caps. */
    usageLimit: { type: 'integer' },               // total uses across all customers
    usageLimitPerCustomer: { type: 'integer' },    // per customer (or per session for guest)
    usageCount: { type: 'integer', default: 0 },

    /** Channel scope — applies only on these sales channels.
     *  Empty = all. */
    channelCodes: { type: 'array', arrayType: 'string' },
    /** Region scope. */
    regionCodes: { type: 'array', arrayType: 'string' },
    /** Customer group scope. */
    customerGroupIds: { type: 'array', arrayType: 'uuid' },

    /** Visual identity — surfaced on storefront banners. */
    bannerText: { type: 'string', length: 250 },
    color: { type: 'string', length: 16 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['isActive'] },
    { columns: ['startsAt'] },
    { columns: ['endsAt'] },
  ]
}
