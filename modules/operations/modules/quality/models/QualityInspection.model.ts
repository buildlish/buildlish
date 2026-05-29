import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Quality Inspection — one inspection event against a QualityPlan.
 *
 *   draft → in_progress → pending_review → passed | failed | conditional
 *                                                                ↘ cancelled
 *
 * On final state, emits `inspection:<outcome>` so downstream flows can
 * react: failed receipts trigger NCR creation + quarantine; passed
 * receipts release stock from the quarantine location.
 *
 * `result` is the rollup of the QualityInspectionLine rows:
 *   - any critical fail → failed
 *   - any major fail → failed (configurable: conditional if NCR opened)
 *   - all pass → passed
 */
@Model({
  tableName: 'ops_quality_inspections',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class QualityInspection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // QC/2026/0001
    description: { type: 'text' },

    // Master spec
    qualityPlanId: { type: 'uuid', reference: { table: 'ops_quality_plans', field: 'id', onDelete: 'SET NULL' } },
    qualityPlanVersion: { type: 'string', length: 30 },                      // snapshot of plan.version

    // What was inspected
    inspectionType: {
      type: 'enum',
      enumName: 'ops_quality_inspection_type_enum',
      enum: ['on_receipt', 'in_process', 'final', 'on_return', 'periodic', 'vendor_audit', 'shelf_life', 'first_article', 'ad_hoc'],
      default: 'on_receipt',
    },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    productInstanceId: { type: 'uuid', reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    qty: { type: 'decimal', precision: 18, scale: 4 },
    uomCode: { type: 'string', length: 20 },

    // Source documents
    goodsReceiptId: { type: 'uuid', reference: { table: 'ops_goods_receipts', field: 'id', onDelete: 'SET NULL' } },
    goodsReceiptLineId: { type: 'uuid', reference: { table: 'ops_goods_receipt_lines', field: 'id', onDelete: 'SET NULL' } },
    salesOrderId: { type: 'uuid' },
    purchaseOrderId: { type: 'uuid' },
    workOrderId: { type: 'uuid' },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Where + when
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    locationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    scheduledAt: { type: 'datetime' },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },

    // Who
    inspectorId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Sampling
    sampleSize: { type: 'integer' },
    populationSize: { type: 'integer' },
    samplingRule: { type: 'string', length: 100 },

    // Outcome
    state: {
      type: 'enum',
      enumName: 'ops_quality_inspection_state_enum',
      enum: ['draft', 'in_progress', 'pending_review', 'passed', 'failed', 'conditional', 'cancelled'],
      default: 'draft',
      required: true,
    },
    result: {
      type: 'enum',
      enumName: 'ops_quality_inspection_result_enum',
      enum: ['pending', 'pass', 'fail', 'partial', 'conditional'],
      default: 'pending',
    },
    checkpointsPassed: { type: 'integer', default: 0 },
    checkpointsFailed: { type: 'integer', default: 0 },
    minorDefectsCount: { type: 'integer', default: 0 },
    majorDefectsCount: { type: 'integer', default: 0 },
    criticalDefectsCount: { type: 'integer', default: 0 },

    // Disposition for failed inspections
    disposition: {
      type: 'enum',
      enumName: 'ops_quality_inspection_disposition_enum',
      enum: ['accept', 'accept_with_deviation', 'rework', 'return_to_vendor', 'scrap', 'use_as_is', 'pending'],
      default: 'pending',
    },
    dispositionNotes: { type: 'text' },

    // NCR opened from this inspection
    ncrId: { type: 'uuid', reference: { table: 'ops_non_conformance_reports', field: 'id', onDelete: 'SET NULL' } },

    // Reporting / certificates
    certificateNumber: { type: 'string', length: 100 },
    certificateUrl: { type: 'string', length: 500 },
    reportUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['qualityPlanId'] },
    { columns: ['productVariantId'] },
    { columns: ['lotId'] },
    { columns: ['vendorId'] },
    { columns: ['state'] },
    { columns: ['result'] },
    { columns: ['scheduledAt'] },
  ]

  static async actionStart(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state !== 'draft') continue
      await (this as any).update(id, { state: 'in_progress', startedAt: now })
      eventBus.emit('inspection:started', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} inspection(s) started`, type: 'info' as const }
  }

  static async actionSubmitForReview(ids: string[]) {
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state !== 'in_progress') continue
      await (this as any).update(id, { state: 'pending_review' })
      eventBus.emit('inspection:submitted', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} inspection(s) submitted for review`, type: 'info' as const }
  }

  static async actionPass(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state === 'passed') continue
      await (this as any).update(id, { state: 'passed', result: 'pass', completedAt: now })
      eventBus.emit('inspection:passed', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} inspection(s) passed`, type: 'success' as const }
  }

  static async actionFail(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state === 'failed') continue
      await (this as any).update(id, { state: 'failed', result: 'fail', completedAt: now })
      eventBus.emit('inspection:failed', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} inspection(s) failed`, type: 'danger' as const }
  }

  static async actionMarkConditional(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state === 'conditional') continue
      await (this as any).update(id, { state: 'conditional', result: 'conditional', completedAt: now })
      eventBus.emit('inspection:conditional', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} inspection(s) conditional`, type: 'warning' as const }
  }
}
