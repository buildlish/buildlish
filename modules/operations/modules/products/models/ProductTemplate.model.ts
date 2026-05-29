import { BaseModel, Model } from '@buildlish/core'

/**
 * Product Template — the "master" product.
 *
 * THREE-LAYER MODEL (cleaner than Odoo's two-layer product.template / product.product):
 *
 *   1. ProductTemplate   — what the product IS ("Toyota Camry 2024", "Cotton T-Shirt")
 *   2. ProductVariant    — a sellable SKU (Camry 2024 + LE + Pearl White; T-Shirt + L + Red)
 *   3. ProductInstance   — a specific physical unit (only when tracking=serial/chassis/imei)
 *                          carries VIN, mileage, condition photos, etc.
 *
 * Why three layers:
 *   - Catalog browsing happens at the template level (one card per model)
 *   - Pricing/stock/orders happen at the variant level
 *   - For serialized assets (cars, machinery), per-unit data lives without
 *     polluting either of the above. Odoo crams this into product.product +
 *     stock.production.lot, which gets messy fast.
 */
@Model({
  tableName: 'ops_product_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 250 },
    code: { type: 'string', required: true, length: 100, unique: true },     // human SKU prefix
    barcode: { type: 'string', length: 100 },                                // EAN/UPC if applicable at template level
    description: { type: 'text' },
    descriptionShort: { type: 'string', length: 500 },

    // Classification
    categoryId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_categories', field: 'id', onDelete: 'RESTRICT' },
    },
    typeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_types', field: 'id', onDelete: 'RESTRICT' },
    },
    brandId: {
      type: 'uuid',
      reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
    },

    // Default values (variants inherit unless overridden)
    listPrice: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    standardCost: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    saleUomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },
    purchaseUomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // Tracking + costing (inherited from category by default, overridable here)
    trackingType: {
      type: 'enum',
      enumName: 'ops_template_tracking_enum',
      enum: ['none', 'lot', 'serial', 'chassis', 'imei'],
      default: 'none',
    },
    costingMethod: {
      type: 'enum',
      enumName: 'ops_template_costing_enum',
      enum: ['standard', 'average', 'fifo', 'lifo', 'per_lot', 'per_serial', 'slv'],
      default: 'average',
    },

    // Catalog presentation
    primaryImageUrl: { type: 'string', length: 500 },
    galleryUrls: { type: 'jsonb' },                  // ordered array
    tags: { type: 'jsonb' },

    // Sale / purchase enablement
    canBeSold: { type: 'boolean', default: true },
    canBePurchased: { type: 'boolean', default: true },
    canBeRented: { type: 'boolean', default: false },

    // SEO (storefront)
    slug: { type: 'string', length: 250 },
    metaTitle: { type: 'string', length: 200 },
    metaDescription: { type: 'string', length: 500 },

    // Lifecycle
    status: {
      type: 'enum',
      enumName: 'ops_template_status_enum',
      enum: ['draft', 'active', 'discontinued', 'archived'],
      default: 'draft',
      required: true,
    },

    // Denormalised counts (refreshed by hooks for fast list rendering)
    variantCount: { type: 'integer', default: 0 },
    activeVariantCount: { type: 'integer', default: 0 },

    // Custom fields per category / tenant
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['categoryId'] },
    { columns: ['typeId'] },
    { columns: ['status'] },
    { columns: ['slug'] },
  ]
}
