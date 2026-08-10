import { BaseModel, Model } from '@buildlish/core'

/**
 * CustomerGroup — a segment with shared commercial terms.
 *
 * Three things drive most B2B price differentiation:
 *
 *   • `defaultDiscount` — flat % off every line for this group
 *   • `pricelistId`     — channel-style override for specific products
 *   • `paymentTermsDays` — NET-30, NET-60 invoicing window
 *
 * The cart engine reads `customerGroupId` on the cart, looks up
 * this row, and:
 *   1. Resolves prices through pricelist (if set)
 *   2. Applies defaultDiscount AT TIME OF LINE ADD as a synthetic
 *      promotion (so the cart's `promotions` array shows it)
 *   3. Lets the order skip immediate payment when paymentTermsDays
 *      > 0 (the order goes `pending_payment` instead of `paid`)
 *
 * Groups also act as a filter dimension for Promotion.rules
 * (`customer_group_in` field) — the PromotionEngine already
 * supports it.
 */
@Model({
  tableName: 'commerce_customer_groups',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A customer segment with shared commercial terms (Wholesale, VIP, Staff).',
    module: 'commerce.customer_groups',
    nameField: 'name',
    summaryFields: ['code', 'defaultDiscount', 'paymentTermsDays', 'isActive'],
  },
})
export class CustomerGroup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    /** Flat percent off every line (0.10 = 10%). 0 = no group
     *  discount, group is just a tag. */
    defaultDiscount: { type: 'decimal', precision: 6, scale: 4, default: 0 },

    /** Group-level pricelist override. Same shape as
     *  SalesChannel.pricelistId; ChannelProduct beats this. */
    pricelistId: {
      type: 'uuid',
      reference: { table: 'pricelists', onDelete: 'SET NULL' },
    },

    /** NET payment terms in days. 0 = pay-now (D2C). */
    paymentTermsDays: { type: 'integer', default: 0 },

    /** Credit line — used by sales-order workflow for OK / hold
     *  decision. */
    creditLimit: { type: 'decimal', precision: 14, scale: 2 },

    /** Whether members of this group are automatically eligible
     *  for free shipping. Applied as a free-shipping promotion
     *  by the cart engine when toggled. */
    freeShipping: { type: 'boolean', default: false },

    /** Optional tax exemption — e.g. resellers with valid tax id.
     *  When true, cart engine zeroes out tax for this group's
     *  members regardless of region defaults. */
    taxExempt: { type: 'boolean', default: false },

    /** Soft VIP / membership tier — drives storefront badges. */
    tier: {
      type: 'enum',
      enumName: 'commerce_customer_group_tier',
      enum: ['standard', 'silver', 'gold', 'platinum', 'vip'],
      default: 'standard',
    },

    /** Sequence — affects which group wins when a customer is in
     *  multiple groups. Higher = wins. */
    priority: { type: 'integer', default: 10 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
    { columns: ['tier'] },
  ]
}
