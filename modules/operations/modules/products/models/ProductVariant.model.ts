import { BaseModel, Model } from '@buildlish/core'

/**
 * Product Variant — the actual sellable SKU.
 *
 * Created by combining attribute values from the parent template's
 * attribute lines (`SKU prefix + size + color`). Carries its own price,
 * cost, barcode, vendor refs, dimensions, and stock.
 *
 * For non-variant products (`hasAttributes=false`), exactly one variant
 * is auto-created mirroring the template — keeping the rest of the system
 * (orders, stock moves, accounting) variant-uniform.
 */
@Model({
  tableName: 'ops_product_variants',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductVariant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    templateId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' },
    },

    // Identity
    sku: { type: 'string', required: true, length: 100, unique: true },
    barcode: { type: 'string', length: 100 },
    name: { type: 'string', length: 250 },         // computed: "Tshirt - Red - L"
    internalRef: { type: 'string', length: 100 },

    // Vendor refs (multi via jsonb: [{vendorId, ref, leadTime}])
    vendorRefs: { type: 'jsonb' },

    // Pricing (overrides template if set)
    listPrice: { type: 'decimal', precision: 18, scale: 4 },
    standardCost: { type: 'decimal', precision: 18, scale: 4 },
    currentCost: { type: 'decimal', precision: 18, scale: 4 },   // last-computed average/SLV

    // Physical
    weight: { type: 'decimal', precision: 12, scale: 4 },
    weightUomCode: { type: 'string', length: 20 },
    weightUomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    length: { type: 'decimal', precision: 12, scale: 4 },
    width: { type: 'decimal', precision: 12, scale: 4 },
    height: { type: 'decimal', precision: 12, scale: 4 },
    volume: { type: 'decimal', precision: 12, scale: 4 },

    // Catalog
    imageUrl: { type: 'string', length: 500 },
    galleryUrls: { type: 'jsonb' },

    // Denormalised stock cache (refreshed by inventory module)
    qtyOnHand: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyReserved: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyAvailable: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyIncoming: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyOutgoing: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    isDefault: { type: 'boolean', default: false },  // first/only variant flag
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['sku'], unique: true },
    { columns: ['templateId'] },
    { columns: ['barcode'] },
    { columns: ['isActive'] },
  ]
}
