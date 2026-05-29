import { BaseModel, Model } from '@buildlish/core'

/**
 * Vendor Pricelist — per-vendor, per-variant pricing with quantity
 * breaks, lead times, and currency. The buying engine uses this to
 * auto-fill PO prices and to pick the best vendor when multiple supply
 * the same product.
 */
@Model({
  tableName: 'ops_vendor_pricelists',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class VendorPricelist extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    vendorId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' } },

    vendorRef: { type: 'string', length: 100 },                  // vendor's SKU
    minQty: { type: 'decimal', precision: 18, scale: 4, default: '1' },
    unitPrice: { type: 'decimal', precision: 18, scale: 4, required: true },
    currencyCode: { type: 'string', length: 3, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    leadTimeDays: { type: 'integer', default: 0 },

    validFrom: { type: 'date' },
    validTo: { type: 'date' },

    priority: { type: 'integer', default: 10 },
    isPreferred: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['vendorId', 'variantId'] },
    { columns: ['variantId', 'isPreferred'] },
    { columns: ['vendorId'] },
  ]
}
