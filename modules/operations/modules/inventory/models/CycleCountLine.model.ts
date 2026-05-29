import { BaseModel, Model } from '@buildlish/core'

/**
 * CycleCountLine — one counted item (variant + location + optional lot/
 * unit) inside a CycleCount. Stores expected vs counted vs variance.
 *
 * The line stays in `pending` until either:
 *   - variance ≤ count.autoPostBelowVariancePct → auto-`posted`
 *   - approver clicks approve → `posted`
 *   - approver rejects → `recounted` (back to pending with `recountedFromLineId`)
 *
 * When `posted`, the engine appends one or two StockLedgerEntry rows
 * (loss or gain) and one StockMove row tagged moveType='adjustment'.
 */
@Model({
  tableName: 'ops_cycle_count_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CycleCountLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    countId: { type: 'uuid', required: true, reference: { table: 'ops_cycle_counts', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    // ─── What was counted ───────────────────────────────────────────
    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    sku: { type: 'string', length: 100 },                                       // denorm
    locationId: { type: 'uuid', required: true, reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'RESTRICT' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    unitId: { type: 'uuid', reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' } },

    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // ─── Quantities ─────────────────────────────────────────────────
    expectedQty: { type: 'decimal', precision: 18, scale: 4 },                  // system-of-record at count start
    countedQty: { type: 'decimal', precision: 18, scale: 4 },
    varianceQty: { type: 'decimal', precision: 18, scale: 4 },                  // counted − expected
    variancePct: { type: 'decimal', precision: 9, scale: 4 },
    varianceValue: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Workflow ───────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_cycle_count_line_state_enum',
      enum: ['pending', 'counted', 'awaiting_recount', 'recounted', 'awaiting_approval', 'posted', 'cancelled'],
      required: true,
      default: 'pending',
    },

    countedAt: { type: 'datetime' },
    countedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    deviceId: { type: 'string', length: 100 },                                  // handheld scanner id

    recountedFromLineId: { type: 'uuid', reference: { table: 'ops_cycle_count_lines', field: 'id', onDelete: 'SET NULL' } },

    // ─── Posting linkage ────────────────────────────────────────────
    adjustmentMoveId: { type: 'uuid', reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'SET NULL' } },
    stockLedgerEntryIds: { type: 'jsonb' },                                     // [SLE ids]

    reason: { type: 'string', length: 200 },
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['countId', 'sequence'] },
    { columns: ['variantId', 'locationId'] },
    { columns: ['state'] },
    { columns: ['lotId'] },
  ]
}
