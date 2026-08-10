import { BaseModel, Model } from '@buildlish/core'

/**
 * ChannelProduct — the per-channel assortment row.
 *
 * Lets a merchant say "Sell this product on online + POS but
 * NOT on marketplace" without duplicating product rows. A
 * channel with `inheritAll = true` automatically considers
 * every product part of its catalog UNLESS this row exists with
 * `excluded = true`.
 *
 * The same row optionally pins a channel-specific price override
 * (when the pricelist mechanism isn't enough — e.g. a one-off
 * marketplace promotion). Engine uses precedence:
 *   1. ChannelProduct.priceOverride (most specific)
 *   2. Channel.pricelistId → pricelist_items
 *   3. Product.price (catalog default)
 */
@Model({
  tableName: 'commerce_channel_products',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class ChannelProduct extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'commerce_sales_channels', onDelete: 'CASCADE' },
    },
    productId: {
      type: 'uuid',
      required: true,
      reference: { table: 'products', onDelete: 'CASCADE' },
    },

    /** When channel.inheritAll = true, this row excludes the
     *  product from the channel. */
    excluded: { type: 'boolean', default: false },

    /** Channel-specific price override (null = use pricelist /
     *  catalog default). */
    priceOverride: { type: 'decimal', precision: 14, scale: 4 },

    /** Per-channel position. */
    sequence: { type: 'integer', default: 10 },

    /** Limit per cart (e.g. "max 2 per customer on marketplace"). */
    qtyLimit: { type: 'integer' },

    /** Channel-specific compare_at price (for crossed-out display). */
    compareAtPrice: { type: 'decimal', precision: 14, scale: 4 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId', 'productId'], unique: true },
    { columns: ['channelId'] },
    { columns: ['productId'] },
    { columns: ['excluded'] },
  ]
}
