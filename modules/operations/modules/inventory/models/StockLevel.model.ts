import { BaseModel, Model } from '@buildlish/core'

/**
 * Stock Level — denormalised summary of on-hand / reserved / available
 * per (variant × location). Refreshed by hooks on every StockMove commit.
 *
 * Why denormalise: the variant card needs "qty on hand across all warehouses",
 * the warehouse dashboard needs "qty by zone", the reorder rule needs
 * "qty available at location X" — all of these would be expensive
 * aggregations over StockUnit. This table makes them O(1) lookups, with
 * the truth still in StockUnit.
 *
 * Realtime: every refresh emits `inventory:level_changed:{warehouseId}`
 * on the eventBus → Socket.IO room → live kanban tiles update.
 */
@Model({
  tableName: 'ops_stock_levels',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class StockLevel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' },
    },
    locationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'CASCADE' },
    },
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },                             // denorm for fast warehouse rollups

    qtyOnHand: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyReserved: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyAvailable: { type: 'decimal', precision: 18, scale: 4, default: '0' },   // on_hand - reserved
    qtyIncoming: { type: 'decimal', precision: 18, scale: 4, default: '0' },    // sum of confirmed receipts
    qtyOutgoing: { type: 'decimal', precision: 18, scale: 4, default: '0' },    // sum of confirmed deliveries

    averageCost: { type: 'decimal', precision: 18, scale: 4 },
    totalValue: { type: 'decimal', precision: 18, scale: 4 },

    lastMoveAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['variantId', 'locationId'], unique: true },
    { columns: ['locationId'] },
    { columns: ['warehouseId'] },
  ]
}
