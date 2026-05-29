import { BaseModel, Model } from '@buildlish/core'

/**
 * Vendor Bill Line — one line item on the vendor's invoice.
 *
 * Links back to the source PO line + goods-receipt line (when known)
 * so 3-way matching can flag variances per row, not just per total.
 */
@Model({
  tableName: 'ops_vendor_bill_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class VendorBillLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    billId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_vendor_bills', field: 'id', onDelete: 'CASCADE' },
    },
    purchaseOrderLineId: {
      type: 'uuid',
      reference: { table: 'ops_purchase_order_lines', field: 'id', onDelete: 'SET NULL' },
    },
    goodsReceiptLineId: {
      type: 'uuid',
      reference: { table: 'ops_goods_receipt_lines', field: 'id', onDelete: 'SET NULL' },
    },

    sequence: { type: 'integer', default: 10 },

    // Classification
    lineType: {
      type: 'enum',
      enumName: 'ops_vendor_bill_line_type_enum',
      enum: ['product', 'service', 'freight', 'tax', 'discount', 'misc'],
      default: 'product',
    },

    // What
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    description: { type: 'text' },

    // Quantity + price as billed
    qty: { type: 'decimal', precision: 18, scale: 4, default: '1', required: true },
    uomCode: { type: 'string', length: 20 },
    unitPrice: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    discountPercent: { type: 'decimal', precision: 6, scale: 3, default: '0' },
    discountAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Tax
    taxIds: { type: 'jsonb' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Totals
    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // 3-way variance vs PO + receipt
    qtyOrdered: { type: 'decimal', precision: 18, scale: 4 },
    qtyReceived: { type: 'decimal', precision: 18, scale: 4 },
    priceVariance: { type: 'decimal', precision: 18, scale: 4 },             // billed - ordered
    qtyVariance: { type: 'decimal', precision: 18, scale: 4 },

    // GL coding
    accountCode: { type: 'string', length: 60 },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['billId', 'sequence'] },
    { columns: ['purchaseOrderLineId'] },
    { columns: ['goodsReceiptLineId'] },
    { columns: ['variantId'] },
  ]
}
