import { BaseModel, Model } from '@buildlish/core'

/**
 * Product — universal catalog row for anything sold or purchased.
 * Type-discriminated so one table serves goods, services, subscriptions,
 * digital downloads, or even raw materials.
 */
@Model({
  tableName: 'products',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Product extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    name:        { type: 'string', required: true, length: 200 },
    sku:         { type: 'string', unique: true, length: 80 },
    barcode:     { type: 'barcode', length: 80 },
    code:        { type: 'string', length: 80,
                   help: 'Optional internal reference distinct from SKU' },
    description: { type: 'text' },

    type: {
      type: 'enum',
      enumName: 'product_type_enum',
      enum: ['good', 'service', 'subscription', 'digital', 'consumable', 'bundle'],
      default: 'good',
      required: true,
    },

    // ── Classification ──
    categoryId: { type: 'uuid',
                  reference: { table: 'product_categories', field: 'id', onDelete: 'SET NULL' } },
    brand:      { type: 'string', length: 120 },
    tags:       { type: 'jsonb' },

    // ── Units & physical ──
    uomId: { type: 'uuid',
             reference: { table: 'uoms', field: 'id', onDelete: 'SET NULL' } },
    weight: { type: 'decimal', precision: 12, scale: 3, help: 'kg (or business-defined)' },
    volume: { type: 'decimal', precision: 12, scale: 3, help: 'm³ (or business-defined)' },

    // ── Pricing (base / list price; pricelists override per-customer) ──
    salesPrice:    { type: 'decimal', precision: 18, scale: 4 },
    purchasePrice: { type: 'decimal', precision: 18, scale: 4 },
    cost:          { type: 'decimal', precision: 18, scale: 4 },
    currencyId:    { type: 'uuid',
                     reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    taxPercent:    { type: 'decimal', precision: 5, scale: 2, default: 0,
                     help: 'Default tax rate; tax engines may override' },

    // ── Sales / Purchase / Inventory flags ──
    isSellable:     { type: 'boolean', default: true,  index: true },
    isPurchasable:  { type: 'boolean', default: true },
    isStockTracked: { type: 'boolean', default: false,
                      help: 'Set true to enable on-hand quantity tracking (inventory module)' },

    // ── Media ──
    image:    { type: 'url', help: 'Primary image URL' },
    images:   { type: 'jsonb', help: 'Gallery — array of URLs' },

    // ── Lifecycle ──
    isActive: { type: 'boolean', default: true, index: true },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['type', 'isActive'] },
    { columns: ['categoryId'] },
    { columns: ['sku'] },
    { columns: ['isSellable'] },
  ]
}
