import { BaseModel, Model } from '@buildlish/core'

/**
 * Stock Location — unlimited-depth hierarchy under a warehouse.
 *
 *   Warehouse (DXB)
 *     └─ Zone "Dry Goods"
 *         └─ Aisle A
 *             └─ Rack A3
 *                 └─ Shelf A3-2
 *                     └─ Bin A3-2-007
 *
 * Locations also represent "virtual" places like customers, vendors,
 * scrap, and in-transit — same model, different `usageType`. This is
 * the standard Odoo-style trick: every stock move has a source and
 * destination location, so a sale becomes "internal → customer".
 *
 * Per-location attachments (plans, photos, labels) live on the Attachment
 * model joined by (model='ops_stock_locations', recordId=location.id).
 */
@Model({
  tableName: 'ops_stock_locations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StockLocation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    fullCode: { type: 'string', length: 200 },     // computed: "DXB/DRY/A/A3/A3-2/A3-2-007"
    description: { type: 'text' },

    warehouseId: {
      type: 'uuid',
      reference: { table: 'ops_warehouses', field: 'id', onDelete: 'CASCADE' },
    },
    parentId: {
      type: 'uuid',
      reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'CASCADE' },
    },
    parentPath: { type: 'string', length: 1000 },  // materialised path for subtree queries

    // What KIND of location this is — drives whether moves through it
    // create accounting entries (customer/vendor = posting; internal = no posting unless costing layer changes).
    usageType: {
      type: 'enum',
      enumName: 'ops_location_usage_enum',
      enum: ['internal', 'view', 'customer', 'vendor', 'production', 'transit', 'scrap', 'inventory_loss', 'returns'],
      required: true,
      default: 'internal',
    },

    // Physical depth in hierarchy: warehouse, zone, aisle, rack, shelf, bin, etc.
    levelType: {
      type: 'enum',
      enumName: 'ops_location_level_enum',
      enum: ['warehouse', 'zone', 'aisle', 'rack', 'shelf', 'bin', 'spot', 'virtual'],
      default: 'bin',
    },

    // Capacity hints (for slotting + AI suggestions). null = unlimited.
    capacityWeight: { type: 'decimal', precision: 12, scale: 4 },
    capacityVolume: { type: 'decimal', precision: 12, scale: 4 },
    capacityUnits: { type: 'integer' },

    // Pick path optimisation (x,y,z within the warehouse)
    coordX: { type: 'decimal', precision: 12, scale: 4 },
    coordY: { type: 'decimal', precision: 12, scale: 4 },
    coordZ: { type: 'decimal', precision: 12, scale: 4 },

    // Removal strategy for picks from this location
    removalStrategy: {
      type: 'enum',
      enumName: 'ops_removal_strategy_enum',
      enum: ['fifo', 'lifo', 'fefo', 'closest_to_door', 'manual'],
      default: 'fifo',
    },

    // Restrict what can be stored here
    allowedCategoryIds: { type: 'jsonb' },
    blockedCategoryIds: { type: 'jsonb' },

    // Realtime presence
    isHighSecurity: { type: 'boolean', default: false },
    requiresInspection: { type: 'boolean', default: false },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['warehouseId'] },
    { columns: ['parentId'] },
    { columns: ['parentPath'] },
    { columns: ['usageType'] },
  ]
}
