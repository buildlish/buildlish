import { BaseModel, Model } from '@buildlish/core'

/**
 * Stock Unit — the smallest addressable inventory record.
 *
 * One row per "thing currently sitting somewhere":
 *   - serial / chassis / IMEI tracking → one row per physical unit
 *   - lot tracking                     → one row per (lot × location)
 *   - no tracking                      → one row per (variant × location)
 *
 * Carries:
 *   - quantity (1 for serialized, n for lot/none)
 *   - identifier (serial / chassis / VIN / IMEI) — denormalised from
 *     ProductInstance for fast queries
 *   - current location
 *   - reservation state
 *   - cost (for per-serial / SLV costing)
 *   - jsonb attachments + custom metadata (photos, condition notes,
 *     placement rag/tag, location placement diagram coords)
 *
 * The inventory engine treats this as the atomic stock object — moves
 * are unit-to-unit or qty-from-pool depending on the tracking type.
 */
@Model({
  tableName: 'ops_stock_units',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StockUnit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' },
    },
    instanceId: {
      type: 'uuid',
      reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' },
    },
    lotId: {
      type: 'uuid',
      reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' },
    },
    locationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'RESTRICT' },
    },

    // Identifier (denormalised from instance/lot for index speed)
    trackingTypeCode: { type: 'string', length: 40 },          // 'none' | 'lot' | 'serial' | 'chassis' | 'imei' | ...
    identifier: { type: 'string', length: 200 },               // serial / chassis / IMEI / lot#

    // Quantity (1 for serialised types; arbitrary for lot/none)
    qty: { type: 'decimal', precision: 18, scale: 4, required: true, default: '0' },
    qtyReserved: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    uomCode: { type: 'string', length: 20 },

    // Placement context inside a location (rack/shelf/bin sub-coords or "rag" tag)
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    placementCode: { type: 'string', length: 100 },             // e.g. 'A3-2-007-LEFT'
    placementTag: { type: 'string', length: 100 },              // colored rag tag for visual ID
    placementCoords: { type: 'jsonb' },                         // { x, y, z, rot } within bin

    // Costing — per-unit cost when the variant uses `per_serial` or `slv` (or FIFO layer ref)
    unitCost: { type: 'decimal', precision: 18, scale: 4 },
    landedCost: { type: 'decimal', precision: 18, scale: 4 },
    costingLayerId: { type: 'uuid', reference: { table: 'ops_costing_layers', field: 'id', onDelete: 'SET NULL' } },                           // FIFO/LIFO layer this unit came from
    currencyCode: { type: 'string', length: 3 },

    // Lifecycle
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    status: {
      type: 'enum',
      enumName: 'ops_stock_unit_status_enum',
      enum: ['available', 'reserved', 'allocated', 'in_transit', 'quarantine', 'damaged', 'scrapped', 'consumed', 'shipped'],
      default: 'available',
      required: true,
    },

    // Per-unit attachments + photos count (Attachment FK joins by model+recordId)
    documentCount: { type: 'integer', default: 0 },
    primaryPhotoUrl: { type: 'string', length: 500 },

    // Free-form metadata. For cars: condition, fuel level, key set #, plate#.
    metadata: { type: 'jsonb' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['variantId'] },
    { columns: ['locationId'] },
    { columns: ['variantId', 'locationId'] },
    { columns: ['instanceId'] },
    { columns: ['lotId'] },
    { columns: ['identifier'] },
    { columns: ['status'] },
    { columns: ['placementTag'] },
  ]
}
