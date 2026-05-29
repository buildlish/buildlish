import { BaseModel, Model } from '@buildlish/core'

/**
 * Goods Receipt Line — what physically arrived, item by item.
 *
 * Compares against the PO line's ordered qty. Discrepancies (short
 * shipment, over shipment, damage) are recorded here for the 3-way
 * match and for vendor SLA reporting.
 */
@Model({
  tableName: 'ops_goods_receipt_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class GoodsReceiptLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    receiptId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_goods_receipts', field: 'id', onDelete: 'CASCADE' },
    },
    purchaseOrderLineId: {
      type: 'uuid',
      reference: { table: 'ops_purchase_order_lines', field: 'id', onDelete: 'SET NULL' },
    },

    sequence: { type: 'integer', default: 10 },

    // What
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    instanceId: { type: 'uuid', reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' } },
    description: { type: 'text' },

    // Quantities (PO vs delivered)
    qtyOrdered: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyReceived: { type: 'decimal', precision: 18, scale: 4, default: '0', required: true },
    qtyAccepted: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyRejected: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyDamaged: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // Cost capture for inventory valuation
    unitCost: { type: 'decimal', precision: 18, scale: 4 },
    landedCost: { type: 'decimal', precision: 18, scale: 4 },                // includes freight, duties
    currencyCode: { type: 'string', length: 3 },

    // Where it landed
    locationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    expiryDate: { type: 'date' },
    serials: { type: 'jsonb' },                                              // [{ serial, productInstanceId }]

    // QC
    qcStatus: {
      type: 'enum',
      enumName: 'ops_goods_receipt_line_qc_status_enum',
      enum: ['pending', 'passed', 'failed', 'partial', 'na'],
      default: 'na',
    },
    qcNotes: { type: 'text' },

    // Discrepancy
    discrepancyReason: { type: 'string', length: 200 },                      // 'short_ship' | 'damaged' | 'wrong_item' | 'expired'
    discrepancyNotes: { type: 'text' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['receiptId', 'sequence'] },
    { columns: ['purchaseOrderLineId'] },
    { columns: ['variantId'] },
    { columns: ['qcStatus'] },
  ]
}
