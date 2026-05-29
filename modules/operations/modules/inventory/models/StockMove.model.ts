import { BaseModel, Model } from '@buildlish/core'

/**
 * Stock Move — the atomic unit of inventory change.
 *
 * Every quantity that enters, leaves, or moves between locations is one
 * StockMove row. A StockEntry (header) usually groups multiple moves.
 *
 * The accounting integration listens to confirmed moves between
 * locations of different `usageType` (e.g. `internal` → `customer` for
 * a sale) to emit COGS / inventory-asset journal entries.
 *
 * For serialized tracking, exactly one StockUnit is referenced per move.
 * For lot/none tracking, qty + variant + lot drives unit selection by
 * the configured removal strategy (FIFO / LIFO / FEFO / closest_to_door).
 */
@Model({
  tableName: 'ops_stock_moves',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StockMove extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    entryId: {
      type: 'uuid',
      reference: { table: 'ops_stock_entries', field: 'id', onDelete: 'CASCADE' },
    },
    reference: { type: 'string', length: 100 },               // human-readable sequence

    // What
    variantId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' },
    },
    qty: { type: 'decimal', precision: 18, scale: 4, required: true },
    uomCode: { type: 'string', length: 20 },

    // Specific unit (serialised) or lot (lot-tracked) — both optional
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    unitId: {
      type: 'uuid',
      reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' },
    },
    lotId: {
      type: 'uuid',
      reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' },
    },

    // From / to (locations)
    sourceLocationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'RESTRICT' },
    },
    destinationLocationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'RESTRICT' },
    },

    // Type classification (drives accounting)
    moveType: {
      type: 'enum',
      enumName: 'ops_move_type_enum',
      enum: ['receipt', 'delivery', 'internal', 'manufacturing', 'return', 'adjustment', 'scrap', 'inventory_loss'],
      required: true,
      default: 'internal',
    },

    state: {
      type: 'enum',
      enumName: 'ops_move_state_enum',
      enum: ['draft', 'waiting', 'partially_available', 'available', 'done', 'cancelled'],
      default: 'draft',
      required: true,
    },

    // Cost recorded at confirmation (snapshot — won't change after `done`)
    unitCost: { type: 'decimal', precision: 18, scale: 4 },
    totalCost: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // Reverse link to source document (sales order / purchase order / mfg order)
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },

    // Accounting journal entry id (set after posting)
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    // Scheduling
    scheduledAt: { type: 'datetime' },
    doneAt: { type: 'datetime' },

    // Operator
    requestedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    confirmedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['variantId'] },
    { columns: ['sourceLocationId'] },
    { columns: ['destinationLocationId'] },
    { columns: ['state'] },
    { columns: ['moveType'] },
    { columns: ['entryId'] },
    { columns: ['scheduledAt'] },
    { columns: ['lotId'] },
    { columns: ['unitId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
  ]
}
