import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'ops_purchase_order_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PurchaseOrderLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    orderId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: { type: 'integer', default: 10 },
    lineType: {
      type: 'enum',
      enumName: 'ops_purchase_line_type_enum',
      enum: ['product', 'service', 'note', 'section', 'freight'],
      default: 'product',
    },

    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    description: { type: 'text' },

    qty: { type: 'decimal', precision: 18, scale: 4, default: '1', required: true },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    qtyReceived: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyBilled: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    unitPrice: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    discountPercent: { type: 'decimal', precision: 6, scale: 3, default: '0' },

    taxIds: { type: 'jsonb' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    expectedDate: { type: 'date' },
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },

    // Analytic dims for accounting allocation
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['orderId'] },
    { columns: ['variantId'] },
    { columns: ['orderId', 'sequence'] },
  ]
}
