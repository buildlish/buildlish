import { BaseModel, Model } from '@buildlish/core'

/**
 * StockLedgerEntry — immutable append-only log of every quantity *and
 * value* change in inventory. The stock-side sibling of acc_ledger_entries.
 *
 *   - StockMove is the *intent* / workflow row (draft → done, can be
 *     edited while in draft).
 *   - StockLedgerEntry is the *finalized* fact, written when a move
 *     transitions to `done`. Reversals append; never mutate.
 *
 * Why we want this on top of StockMove + CostingLayer:
 *   - CostingLayer tracks valuation (FIFO/LIFO/avg slices). It does
 *     NOT log per-variant per-location running quantity, which every
 *     stock report needs.
 *   - StockMove can be cancelled / undone in draft. Reports must read
 *     from a stable, post-only log so they don't see ghost rows.
 *   - The matching `valuationRate` + `qtyAfterTxn` denorm here gives
 *     reports O(1) "what was the cost on this date" without scanning
 *     CostingLayer slices.
 *
 * Better than ERPNext's `Stock Ledger Entry`:
 *   - Stores BOTH valuation rate AND average rate (rolling avg) so a
 *     valuation-method-change report doesn't need a recompute.
 *   - First-class `txnKind` discriminator (receipt/delivery/transfer/
 *     manufacture/scrap/adjustment/return/reservation_release).
 *   - Multi-dim (variant + lot + unit + location + warehouse) so
 *     pivots don't need joins.
 *   - Optional `glLedgerEntryId` back-reference into accounting's
 *     LedgerEntry so the stock log and the GL log are linked at the
 *     row level for perfect drill-back.
 */
@Model({
  tableName: 'ops_stock_ledger_entries',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class StockLedgerEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ─── Source pointers ─────────────────────────────────────────────
    moveId: { type: 'uuid', required: true, reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'RESTRICT' } },
    entryId: { type: 'uuid', reference: { table: 'ops_stock_entries', field: 'id', onDelete: 'SET NULL' } },

    // ─── What ───────────────────────────────────────────────────────
    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    templateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'SET NULL' } },                 // denorm
    sku: { type: 'string', length: 100 },                                       // denorm — fast scan
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    unitId: { type: 'uuid', reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' } },

    // ─── Where ──────────────────────────────────────────────────────
    locationId: { type: 'uuid', required: true, reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'RESTRICT' } },
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },                       // denorm
    counterpartyLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },        // the "other side" of a transfer
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },                                 // denorm for multi-branch pivot

    // ─── What kind ──────────────────────────────────────────────────
    txnKind: {
      type: 'enum',
      enumName: 'ops_sle_txn_kind_enum',
      enum: ['receipt', 'delivery', 'internal_transfer', 'manufacture_in', 'manufacture_out', 'subcontract_in', 'subcontract_out', 'scrap', 'adjustment', 'return_in', 'return_out', 'cycle_count_correction', 'opening_balance', 'reversal'],
      required: true,
      default: 'adjustment',
    },

    direction: {
      type: 'enum',
      enumName: 'ops_sle_direction_enum',
      enum: ['in', 'out'],
      required: true,
    },

    postingDate: { type: 'date', required: true },
    postedAt: { type: 'datetime', required: true },

    // ─── Quantity ───────────────────────────────────────────────────
    qty: { type: 'decimal', precision: 18, scale: 4, required: true },                  // signed by direction at the controller; absolute value here
    signedQty: { type: 'decimal', precision: 18, scale: 4, required: true },            // +in / −out — running balance = SUM(signedQty)
    qtyAfterTxn: { type: 'decimal', precision: 18, scale: 4 },                          // variant+location running balance, denorm

    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // ─── Valuation (cost) ───────────────────────────────────────────
    valuationRate: { type: 'decimal', precision: 18, scale: 6 },                        // per uom, at this txn
    valuationAmount: { type: 'decimal', precision: 24, scale: 6 },                      // qty × valuationRate (always positive)
    movingAvgRate: { type: 'decimal', precision: 18, scale: 6 },                        // post-txn rolling average for this variant+location
    valuationMethod: {
      type: 'enum',
      enumName: 'ops_sle_valuation_method_enum',
      enum: ['standard', 'average', 'fifo', 'lifo', 'per_lot', 'per_serial', 'slv'],
    },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Linkage to other modules ───────────────────────────────────
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
    voucherCode: { type: 'string', length: 60 },                                        // e.g. PR-2026-00001 / DN-2026-00010

    glLedgerEntryIds: { type: 'jsonb' },                                                // [acc_ledger_entries ids] generated by this SLE
    costingLayerId: { type: 'uuid', reference: { table: 'ops_costing_layers', field: 'id', onDelete: 'SET NULL' } },

    // ─── Reversal ───────────────────────────────────────────────────
    isReversal: { type: 'boolean', default: false, required: true },
    reversesEntryId: { type: 'uuid', reference: { table: 'ops_stock_ledger_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['moveId'] },
    { columns: ['variantId', 'locationId', 'postingDate'] },                            // primary stock balance scan
    { columns: ['variantId', 'warehouseId', 'postingDate'] },                           // wh-level balance
    { columns: ['lotId', 'postingDate'] },                                              // lot-level balance / expiry
    { columns: ['unitId'] },
    { columns: ['sku', 'postingDate'] },
    { columns: ['txnKind', 'postingDate'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['postingDate'] },
  ]
}
