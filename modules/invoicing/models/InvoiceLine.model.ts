import { BaseModel, Model } from '@buildlish/core'

/**
 * InvoiceLine — one row on an invoice. Each line references a product
 * (optional — free-text lines work too) and stores its own quantity,
 * unit price, discount %, and tax %. The header recomputes totals
 * from the sum of its lines whenever a line changes.
 */
@Model({
  tableName: 'invoice_lines',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class InvoiceLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    invoiceId: { type: 'uuid', required: true,
                 reference: { table: 'invoices', field: 'id', onDelete: 'CASCADE' } },

    productId: { type: 'uuid',
                 reference: { table: 'products', field: 'id', onDelete: 'SET NULL' } },

    // Snapshot fields — frozen at line creation so a product rename
    // never alters historical invoices.
    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    sku:         { type: 'string', length: 80 },

    // ── Quantity / pricing ──
    quantity:        { type: 'decimal', precision: 18, scale: 4, default: 1, required: true },
    uomId:           { type: 'uuid',
                       reference: { table: 'uoms', field: 'id', onDelete: 'SET NULL' } },
    unitPrice:       { type: 'decimal', precision: 18, scale: 4, default: 0, required: true },
    discountPercent: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    taxPercent:      { type: 'decimal', precision: 5, scale: 2, default: 0 },

    // ── Computed totals (recomputed by the line handler before save) ──
    subtotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    taxAmount:{ type: 'decimal', precision: 18, scale: 4, default: 0 },
    total:    { type: 'decimal', precision: 18, scale: 4, default: 0 },

    sequence: { type: 'integer', default: 10 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['invoiceId'] },
    { columns: ['productId'] },
  ]
}
