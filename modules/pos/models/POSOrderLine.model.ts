import { BaseModel, Model } from '@buildlish/core'

/**
 * POSOrderLine — one line item on a POS order.
 *
 * `productId` REFERENCES the universal `products` table — the POS
 * doesn't duplicate the catalog. Price + name + tax are SNAPSHOTS
 * captured at scan time so a future product price change doesn't
 * retroactively alter historical receipts. This snapshotting
 * pattern is what makes accounting / financial audit reliable.
 *
 * UoM-aware: `qty` is in the product's selling unit (each, kg,
 * litre). For weighable items the scanner / scale fills `qty`
 * with the measured amount.
 */
@Model({
  tableName: 'pos_order_lines',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class POSOrderLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    orderId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_orders', onDelete: 'CASCADE' },
    },

    /** Reference to the universal catalog — no duplication. */
    productId: {
      type: 'uuid',
      required: true,
      reference: { table: 'products', onDelete: 'RESTRICT' },
    },
    /** Snapshot of product.name at scan time — survives a later
     *  rename + protects the audit trail. */
    productName: { type: 'string', length: 250 },
    /** Optional product code / SKU snapshot for searchable history. */
    productCode: { type: 'string', length: 100 },

    /** Selling UoM at the time of sale — denormalized for the
     *  same reason as productName. */
    uom: { type: 'string', length: 20 },

    qty: { type: 'decimal', precision: 14, scale: 4, default: 1 },
    /** Unit price BEFORE line discount, AFTER pricelist resolution. */
    unitPrice: { type: 'decimal', precision: 14, scale: 4, default: 0 },

    /** Line-level discount. */
    discountType: {
      type: 'enum',
      enumName: 'pos_line_discount_type',
      enum: ['none', 'percent', 'fixed'],
      default: 'none',
    },
    discountValue: { type: 'decimal', precision: 14, scale: 4 },

    /** Tax rate snapshot. Engine prefers this over re-querying
     *  the product's tax category. */
    taxRate: { type: 'decimal', precision: 6, scale: 4, default: 0 },

    /** Rolled values — engine writes these on save. */
    subtotalAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    discountAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    taxAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    totalAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },

    /** Optional row note (e.g. "no onions"). Printed on the
     *  receipt + kitchen ticket. */
    note: { type: 'string', length: 300 },

    /** Sequence on the receipt — lets users reorder lines for
     *  visual grouping (e.g. all drinks first). */
    sequence: { type: 'integer', default: 10 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['orderId'] },
    { columns: ['productId'] },
    { columns: ['orderId', 'sequence'] },
  ]
}
