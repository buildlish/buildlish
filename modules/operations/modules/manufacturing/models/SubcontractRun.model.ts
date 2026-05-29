import { BaseModel, Model } from '@buildlish/core'

/**
 * SubcontractRun — when the recipe is executed by a 3rd party.
 *
 *   - Couples a ProductionRun with the vendor, the supplied components
 *     (`materialsIssued` jsonb), and the finished-goods receipt.
 *   - Tracks the value-add the vendor charges separately from material
 *     value — accounting posts material at cost (still owned) and the
 *     vendor charge as an expense.
 *   - Better than ERPNext's "Subcontracting Order" because the same
 *     ProductionRun state machine applies — you don't learn two systems.
 */
@Model({
  tableName: 'ops_subcontract_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SubcontractRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // SC-2026-00001
    productionRunId: { type: 'uuid', required: true, reference: { table: 'ops_production_runs', field: 'id', onDelete: 'CASCADE' } },

    subcontractorId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    purchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },
    purchaseOrderLineId: { type: 'uuid' },                                      // FK declared in purchase module

    // ─── Materials issued to vendor (we still own them) ─────────────
    materialsIssued: { type: 'jsonb' },                                         // [{variantId, qty, locationId, lotId, unitCost}]
    materialsIssuedAt: { type: 'datetime' },
    materialsReturnedAt: { type: 'datetime' },                                  // any leftovers returned
    materialsConsumedQty: { type: 'jsonb' },                                    // {variantId: qty} actually consumed

    // ─── Charges ────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    valueAddCharge: { type: 'decimal', precision: 24, scale: 6 },               // vendor's invoice for labour
    materialsValueAtIssue: { type: 'decimal', precision: 24, scale: 6 },
    plannedDeliveryAt: { type: 'datetime' },
    actualDeliveryAt: { type: 'datetime' },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_subcontract_run_state_enum',
      enum: ['draft', 'po_sent', 'materials_issued', 'in_progress', 'goods_received', 'quality_check', 'completed', 'cancelled'],
      required: true,
      default: 'draft',
    },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productionRunId'] },
    { columns: ['subcontractorId'] },
    { columns: ['state'] },
    { columns: ['plannedDeliveryAt'] },
  ]
}
