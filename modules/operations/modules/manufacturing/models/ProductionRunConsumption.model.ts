import { BaseModel, Model } from '@buildlish/core'

/**
 * ProductionRunConsumption — one component consumption event in a
 * production run. Append-only.
 *
 *   - For `pre_pick` lines, written when components issue to WIP.
 *   - For `back_flush` lines, written when output is reported.
 *   - For `manual` lines, written when operator confirms.
 *   - For substitutes, `originalRecipeLineId` is the planned line and
 *     `substituteForVariantId` flags what was swapped — variance reports
 *     stay accurate.
 */
@Model({
  tableName: 'ops_production_run_consumptions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductionRunConsumption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'ops_production_runs', field: 'id', onDelete: 'CASCADE' } },
    runStepId: { type: 'uuid', reference: { table: 'ops_production_run_steps', field: 'id', onDelete: 'SET NULL' } },
    recipeLineId: { type: 'uuid', reference: { table: 'ops_recipe_lines', field: 'id', onDelete: 'SET NULL' } },
    originalRecipeLineId: { type: 'uuid', reference: { table: 'ops_recipe_lines', field: 'id', onDelete: 'SET NULL' } },          // when substituted

    // ─── What was consumed ──────────────────────────────────────────
    componentVariantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    substituteForVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    unitId: { type: 'uuid', reference: { table: 'ops_stock_units', field: 'id', onDelete: 'SET NULL' } },
    sourceLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    qty: { type: 'decimal', precision: 18, scale: 4, required: true },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // ─── Cost snapshot ──────────────────────────────────────────────
    unitCost: { type: 'decimal', precision: 18, scale: 6 },
    totalCost: { type: 'decimal', precision: 24, scale: 6 },
    currencyCode: { type: 'string', length: 3 },
    consumptionMode: {
      type: 'enum',
      enumName: 'ops_production_consumption_mode_enum',
      enum: ['pre_pick', 'back_flush', 'manual', 'phantom'],
      required: true,
      default: 'pre_pick',
    },

    consumedAt: { type: 'datetime', required: true },
    confirmedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Linkage ────────────────────────────────────────────────────
    stockMoveId: { type: 'uuid', reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'SET NULL' } },
    stockLedgerEntryId: { type: 'uuid', reference: { table: 'ops_stock_ledger_entries', field: 'id', onDelete: 'SET NULL' } },

    isReversal: { type: 'boolean', default: false },
    reversesConsumptionId: { type: 'uuid', reference: { table: 'ops_production_run_consumptions', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['runId', 'consumedAt'] },
    { columns: ['runStepId'] },
    { columns: ['componentVariantId'] },
    { columns: ['lotId'] },
    { columns: ['stockMoveId'] },
  ]
}
