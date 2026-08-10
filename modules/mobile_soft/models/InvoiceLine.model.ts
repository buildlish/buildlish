import { BaseModel, Model } from '@buildlish/core'

/**
 * MsInvoiceLine — one row per item on an invoice. For serialized items
 * a line references exactly one ImeiUnit (qty is 1); accessories use
 * quantity with no imeiUnitId. `unitCost` is copied from the ImeiUnit's
 * purchase cost at sale time so profit is locked to the actual handset,
 * not the item's current average.
 */
@Model({
  tableName: 'mobile_soft_invoice_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class MsInvoiceLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    invoiceId: { type: 'uuid', required: true, reference: { table: 'mobile_soft_invoices', field: 'id', onDelete: 'CASCADE' } },
    productId: { type: 'uuid', required: true, reference: { table: 'products', field: 'id', onDelete: 'SET NULL' } }, // standard catalog
    imeiUnitId: { type: 'uuid', reference: { table: 'mobile_soft_imei_units', field: 'id', onDelete: 'SET NULL' } },

    description: { type: 'string', length: 300 },
    quantity: { type: 'integer', default: 1, required: true },
    unitPrice: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    discountPercent: { type: 'decimal', precision: 6, scale: 3, default: '0' },
    discountAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    taxRate: { type: 'decimal', precision: 6, scale: 3, default: '0' },
    taxAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    unitCost: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    lineTotal: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    lineProfit: { type: 'decimal', precision: 16, scale: 2, default: '0' },

    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['invoiceId', 'sequence'] },
    { columns: ['productId'] },
    { columns: ['imeiUnitId'] },
  ]
}
