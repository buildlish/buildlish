import { BaseModel, Model } from '@buildlish/core'

/**
 * Product Instance — a specific physical unit of a serialized variant.
 *
 * Created automatically when stock is received for a variant whose
 * trackingType is `serial`, `chassis`, or `imei`. Carries the per-unit
 * data that makes serialized assets first-class:
 *
 *   - Cars: VIN, chassis #, mileage, color override, fuel level, condition
 *           photos, keys location, service history reference.
 *   - Phones: IMEI, sim status, lock state.
 *   - Machinery: serial, install location, warranty start, last service.
 *
 * This is the layer Odoo lacks. Their `stock.production.lot` carries
 * a serial number but no first-class extension for per-unit metadata,
 * documents, or images — customers have to bolt on custom fields per
 * model. Here, instances are a real table you can build views over,
 * search across, and attach typed documents to.
 */
@Model({
  tableName: 'ops_product_instances',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductInstance extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' },
    },

    // Identity — exactly ONE of these is required per instance (enforced in app)
    serialNumber: { type: 'string', length: 200 },
    chassisNumber: { type: 'string', length: 200 },
    vin: { type: 'string', length: 50 },
    imei: { type: 'string', length: 30 },

    // Current location (denormalised — authoritative is stock_unit table)
    currentLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    // Per-instance state (variant-level state is on the variant; this is finer)
    status: {
      type: 'enum',
      enumName: 'ops_instance_status_enum',
      enum: ['in_stock', 'reserved', 'in_transit', 'sold', 'consumed', 'scrapped', 'returned', 'lost'],
      default: 'in_stock',
      required: true,
    },

    // Condition (graded assets — useful for cars, used machinery, refurb electronics)
    condition: {
      type: 'enum',
      enumName: 'ops_instance_condition_enum',
      enum: ['new', 'like_new', 'excellent', 'good', 'fair', 'poor', 'damaged'],
    },

    // Per-instance attribute overrides (color, mileage, etc.)
    // Stored as { attributeId: value } so we can index efficiently.
    instanceAttributes: { type: 'jsonb' },

    // Per-instance documents — photos, certificates, inspection reports.
    // The Attachment model joins via (model, recordId) so this is just for fast lookup.
    documentCount: { type: 'integer', default: 0 },
    primaryPhotoUrl: { type: 'string', length: 500 },

    // Cost carried with this specific unit (for SLV / per-serial costing)
    acquisitionCost: { type: 'decimal', precision: 18, scale: 4 },
    landedCost: { type: 'decimal', precision: 18, scale: 4 },         // includes freight + duties
    currentValuation: { type: 'decimal', precision: 18, scale: 4 },

    // Sourcing / lifecycle
    purchaseDate: { type: 'date' },
    purchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },
    receiptDate: { type: 'date' },
    saleDate: { type: 'date' },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    warrantyStart: { type: 'date' },
    warrantyEnd: { type: 'date' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['variantId'] },
    { columns: ['serialNumber'] },
    { columns: ['chassisNumber'] },
    { columns: ['vin'] },
    { columns: ['imei'] },
    { columns: ['status'] },
    { columns: ['currentLocationId'] },
  ]
}
