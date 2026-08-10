import { BaseModel, Model } from '@buildlish/core'

/**
 * Sales Order Line — one line per variant on a sales order.
 *
 * For serialised products (cars, machinery), the line can reserve a
 * specific ProductInstance — fixing the exact unit sold ("chassis #
 * JTDBE32K003123456"). The reservation engine bridges this to a
 * StockReservation on the unit so two reps can't sell the same car.
 */
@Model({
  tableName: 'ops_sales_order_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalesOrderLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    orderId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: { type: 'integer', default: 10 },

    // Line classification
    lineType: {
      type: 'enum',
      enumName: 'ops_sales_line_type_enum',
      enum: ['product', 'service', 'note', 'section', 'discount', 'shipping'],
      default: 'product',
    },

    // What
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    instanceId: { type: 'uuid', reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' } },
    description: { type: 'text' },

    // Quantity + UoM
    qty: { type: 'decimal', precision: 18, scale: 4, default: '1', required: true },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    qtyDelivered: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyInvoiced: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyReserved: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Pricing
    unitPrice: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    discountPercent: { type: 'decimal', precision: 6, scale: 3, default: '0' },
    discountAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Tax (array of tax ids)
    taxIds: { type: 'jsonb' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Totals
    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Margin tracking (filled at confirm time, using current_cost)
    unitCost: { type: 'decimal', precision: 18, scale: 4 },
    marginAmount: { type: 'decimal', precision: 18, scale: 4 },
    marginPercent: { type: 'decimal', precision: 6, scale: 3 },

    // Delivery
    scheduledAt: { type: 'datetime' },
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },

    // Custom + analytic dims (project/department/campaign for accounting)
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['orderId'] },
    { columns: ['variantId'] },
    { columns: ['instanceId'] },
    { columns: ['orderId', 'sequence'] },
  ]
}
