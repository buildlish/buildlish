import { BaseModel, Model } from '@buildlish/core'

/**
 * Costing Layer — one row per cost batch for FIFO / LIFO / SLV.
 *
 * Receipts create layers (qty, unit_cost). Issues consume from layers
 * in FIFO/LIFO order, producing COGS = sum(consumed_qty × layer_cost).
 * For SLV (Specific Lot Valuation), the layer is bound to a single
 * StockLot and consumed only by issues that pull from that lot.
 *
 * Average-cost products write to a single rolling layer (replaced on
 * each receipt). Standard-cost products skip layering entirely and
 * post the variance to a price-variance account.
 */
@Model({
  tableName: 'ops_costing_layers',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CostingLayer extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' } },
    locationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    unitId: { type: 'uuid', reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' } },

    method: {
      type: 'enum',
      enumName: 'ops_costing_method_enum',
      enum: ['standard', 'average', 'fifo', 'lifo', 'per_lot', 'per_serial', 'slv'],
      required: true,
    },

    qty: { type: 'decimal', precision: 18, scale: 4, required: true },
    qtyRemaining: { type: 'decimal', precision: 18, scale: 4, required: true },
    unitCost: { type: 'decimal', precision: 18, scale: 4, required: true },
    landedCost: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // Source: which receipt move created this layer
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    sourceMoveId: { type: 'uuid', reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'SET NULL' } },
    sourcePartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    receivedAt: { type: 'datetime' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['variantId', 'method'] },
    { columns: ['variantId', 'qtyRemaining'] },                  // for FIFO/LIFO consumption queries
    { columns: ['lotId'] },
    { columns: ['unitId'] },
    { columns: ['receivedAt'] },
  ]
}
