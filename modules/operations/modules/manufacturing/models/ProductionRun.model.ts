import { BaseModel, Model } from '@buildlish/core'

/**
 * ProductionRun — one instance of executing a Recipe. Replaces "Work
 * Order" (ERPNext) / "Manufacturing Order" (Odoo).
 *
 * Better than both:
 *   - The Recipe version that started the run is captured by id —
 *     edits to the Recipe afterwards never affect this run's history.
 *   - WIP (work-in-progress) value is computed live from the
 *     ConsumptionLog rows + completed ProductionRunSteps, so dashboards
 *     never need a nightly recompute.
 *   - `runMode`: `make_to_stock` / `make_to_order` / `engineer_to_order`
 *     / `repair` / `disassembly` / `rework` — covers more shapes than
 *     ERPNext's binary stock/order.
 *   - `targetQty` vs `goodQty` vs `scrapQty` vs `byproductQty` tracked
 *     separately so yield reports are immediate.
 */
@Model({
  tableName: 'ops_production_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductionRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // PR-2026-00001
    name: { type: 'string', length: 200 },
    reference: { type: 'string', length: 200 },                                 // SO ref / customer PO

    // ─── Recipe (snapshotted) ───────────────────────────────────────
    recipeId: { type: 'uuid', required: true, reference: { table: 'ops_recipes', field: 'id', onDelete: 'RESTRICT' } },
    recipeVersion: { type: 'string', length: 30 },                              // denorm
    productTemplateId: { type: 'uuid', required: true, reference: { table: 'ops_product_templates', field: 'id', onDelete: 'RESTRICT' } },
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },

    // ─── Quantities ─────────────────────────────────────────────────
    targetQty: { type: 'decimal', precision: 18, scale: 4, required: true },
    producedQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    goodQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },        // passed QC
    scrapQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    byproductQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    yieldPct: { type: 'decimal', precision: 5, scale: 2 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },
    uomCode: { type: 'string', length: 20 },

    // ─── Locations ──────────────────────────────────────────────────
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    sourceLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    wipLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    destinationLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    // ─── Style ──────────────────────────────────────────────────────
    runMode: {
      type: 'enum',
      enumName: 'ops_production_run_mode_enum',
      enum: ['make_to_stock', 'make_to_order', 'engineer_to_order', 'repair', 'rework', 'disassembly', 'subcontract'],
      required: true,
      default: 'make_to_stock',
    },
    priority: {
      type: 'enum',
      enumName: 'ops_production_run_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'rush'],
      default: 'normal',
    },

    // ─── Scheduling ─────────────────────────────────────────────────
    plannedStartAt: { type: 'datetime' },
    plannedEndAt: { type: 'datetime' },
    actualStartedAt: { type: 'datetime' },
    actualCompletedAt: { type: 'datetime' },

    // ─── State machine ──────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_production_run_state_enum',
      enum: ['draft', 'awaiting_components', 'ready', 'in_progress', 'paused', 'awaiting_quality', 'completed', 'closed', 'cancelled'],
      required: true,
      default: 'draft',
    },

    // ─── Source / linkage ───────────────────────────────────────────
    sourceModel: { type: 'string', length: 100 },                               // 'ops_sales_orders', 'mrp_plan', etc.
    sourceRecordId: { type: 'uuid' },
    parentRunId: { type: 'uuid', reference: { table: 'ops_production_runs', field: 'id', onDelete: 'SET NULL' } },           // sub-assemblies
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },

    // ─── Subcontracting ─────────────────────────────────────────────
    subcontractorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    subcontractPurchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },

    // ─── Costing (cached) ───────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    plannedMaterialCost: { type: 'decimal', precision: 24, scale: 6 },
    plannedLaborCost: { type: 'decimal', precision: 24, scale: 6 },
    plannedOverheadCost: { type: 'decimal', precision: 24, scale: 6 },
    actualMaterialCost: { type: 'decimal', precision: 24, scale: 6 },
    actualLaborCost: { type: 'decimal', precision: 24, scale: 6 },
    actualOverheadCost: { type: 'decimal', precision: 24, scale: 6 },
    wipValue: { type: 'decimal', precision: 24, scale: 6 },                     // live

    // ─── AI / analytics ─────────────────────────────────────────────
    aiPredictedYieldPct: { type: 'decimal', precision: 5, scale: 2 },
    aiPredictedCompletionAt: { type: 'datetime' },

    // ─── Multi-dim (denorm to GL) ───────────────────────────────────
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },

    requestedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    confirmedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['recipeId'] },
    { columns: ['productTemplateId'] },
    { columns: ['state'] },
    { columns: ['plannedStartAt'] },
    { columns: ['salesOrderId'] },
    { columns: ['parentRunId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['subcontractorId'] },
  ]
}
