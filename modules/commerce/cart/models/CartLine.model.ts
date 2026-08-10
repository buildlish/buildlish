import { BaseModel, Model } from '@buildlish/core'

/**
 * CartLine — one item in a cart.
 *
 * REFERENCES `products.id` like POSOrderLine does — no catalog
 * duplication. Snapshots are kept for the same reason: a future
 * product rename or price change shouldn't retroactively change
 * an in-flight cart's display.
 *
 * Pricing is resolved by PriceEngine when the line is created,
 * then snapshotted onto `unitPrice`, `taxRate`, etc. Editing qty
 * only mutates the qty + recomputes the line totals — the
 * resolved unitPrice stays sticky to honour what the shopper
 * agreed to add.
 */
@Model({
  tableName: 'commerce_cart_lines',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class CartLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cartId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_carts', onDelete: 'CASCADE' },
    },

    /** Catalog reference. */
    productId: {
      type: 'uuid', required: true,
      reference: { table: 'products', onDelete: 'RESTRICT' },
    },

    /** Snapshots. */
    productName: { type: 'string', length: 250 },
    productCode: { type: 'string', length: 100 },
    productImageUrl: { type: 'url' },
    uom: { type: 'string', length: 20 },

    qty: { type: 'decimal', precision: 14, scale: 4, default: 1 },
    /** Resolved price AT TIME OF ADD. Drives total math. */
    unitPrice: { type: 'decimal', precision: 14, scale: 4, default: 0 },

    /** Line-level discount (from promotions). */
    discountAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    /** Which promotion(s) hit this line. */
    discountSources: { type: 'jsonb' },

    /** Tax rate AT TIME OF ADD. */
    taxRate: { type: 'decimal', precision: 6, scale: 4, default: 0 },

    /** Rolled values — recomputed on every change. */
    subtotalAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    taxAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    totalAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },

    /** Whether this line is fully discounted away (free with
     *  promotion). The CartEngine skips inventory reservation
     *  for free items by default. */
    isFreeItem: { type: 'boolean', default: false },

    /** Variant attributes the shopper picked (size, colour, …)
     *  for display only — not used for math. */
    variantSelections: { type: 'jsonb' },

    /** Optional per-line note. */
    note: { type: 'string', length: 300 },

    sequence: { type: 'integer', default: 10 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cartId'] },
    { columns: ['productId'] },
    { columns: ['cartId', 'productId'] },
  ]
}
