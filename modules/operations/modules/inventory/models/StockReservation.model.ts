import { BaseModel, Model } from '@buildlish/core'

/**
 * Stock Reservation — soft hold against a unit/lot for a future move.
 *
 * Sales orders, manufacturing orders, and pick lists all reserve stock
 * BEFORE the actual move runs. Reservations make `qtyAvailable` accurate
 * (= on_hand − reserved) so two pickers don't race for the same item.
 *
 * Separate from StockMove because:
 *   - reservations expire (timeouts, cancellations) without leaving move
 *     history rows
 *   - one move can be served from multiple reservations
 *   - a reservation can be partial and slide between units
 */
@Model({
  tableName: 'ops_stock_reservations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StockReservation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' } },
    locationId: { type: 'uuid', required: true, reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'CASCADE' } },
    unitId: { type: 'uuid', reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },

    qty: { type: 'decimal', precision: 18, scale: 4, required: true },
    uomCode: { type: 'string', length: 20 },

    // Holder
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    sourceModel: { type: 'string', length: 100 },              // e.g. 'ops_sales_orders'
    sourceRecordId: { type: 'uuid' },
    sourceLineId: { type: 'uuid', reference: { table: 'ops_sales_order_lines', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'ops_reservation_state_enum',
      enum: ['active', 'partial', 'fulfilled', 'expired', 'cancelled'],
      default: 'active',
      required: true,
    },

    expiresAt: { type: 'datetime' },
    priority: { type: 'integer', default: 100 },
  }

  static indexes = [
    { columns: ['variantId', 'locationId'] },
    { columns: ['unitId'] },
    { columns: ['lotId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['state'] },
    { columns: ['expiresAt'] },
  ]
}
