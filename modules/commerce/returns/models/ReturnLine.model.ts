import { BaseModel, Model } from '@buildlish/core'

/**
 * ReturnLine — one item-line in a return.
 *
 * References the original sales-order line + product. On receipt
 * the inspector marks `condition`:
 *   • resalable   — restock as normal
 *   • damaged     — write off
 *   • missing     — partial return; refund denied for this line
 *
 * `refundAmount` is per-line so partial refunds work cleanly
 * (return 1 of 3 of a product → refund only that line).
 */
@Model({
  tableName: 'commerce_return_lines',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class ReturnLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    returnId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_returns', onDelete: 'CASCADE' },
    },

    /** Pointer to the original sales order line. */
    salesOrderLineId: { type: 'uuid' },
    /** Snapshots so the row stays meaningful if the original
     *  product / order is removed. */
    productId: { type: 'uuid', required: true },
    productName: { type: 'string', length: 250 },
    productCode: { type: 'string', length: 100 },

    qtyRequested: { type: 'decimal', precision: 14, scale: 4, required: true },
    qtyReceived: { type: 'decimal', precision: 14, scale: 4, default: 0 },

    /** Per-line reason — customer picks from a curated list. */
    reasonCode: { type: 'string', length: 100 },
    customerNote: { type: 'string', length: 500 },

    /** Inspector verdict on receipt. */
    condition: {
      type: 'enum',
      enumName: 'commerce_return_line_condition',
      enum: ['pending', 'resalable', 'damaged', 'missing', 'wrong_item'],
      default: 'pending',
    },
    conditionNote: { type: 'string', length: 500 },

    /** Per-line refund amount — sum of these on the Return rolls
     *  to Return.refundAmount. */
    refundAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },

    /** Whether stock was restocked at receive time. */
    restocked: { type: 'boolean', default: false },
    restockedQty: { type: 'decimal', precision: 14, scale: 4 },
    restockedAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['returnId'] },
    { columns: ['salesOrderLineId'] },
    { columns: ['productId'] },
    { columns: ['condition'] },
  ]
}
