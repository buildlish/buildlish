import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Non-Conformance Report (NCR) — a documented quality issue. Captures
 * the deviation, immediate containment action, root-cause analysis
 * (5-why / fishbone), and disposition of the affected stock.
 *
 *   draft → open → investigation → containment → resolved → verified → closed
 *                                              ↘ rejected
 *                                              ↘ cancelled
 *
 * One NCR can spawn one or more CorrectiveAction rows (CAPA).
 */
@Model({
  tableName: 'ops_non_conformance_reports',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class NonConformanceReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // NCR/2026/0001
    title: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Classification
    ncrType: {
      type: 'enum',
      enumName: 'ops_ncr_type_enum',
      enum: ['incoming', 'in_process', 'final', 'customer_complaint', 'audit_finding', 'supplier', 'internal', 'other'],
      default: 'incoming',
    },
    severity: {
      type: 'enum',
      enumName: 'ops_ncr_severity_enum',
      enum: ['minor', 'major', 'critical', 'safety'],
      default: 'minor',
    },
    defectCategory: { type: 'string', length: 100 },                         // 'dimensional' | 'cosmetic' | 'functional' | 'documentation'
    defectCode: { type: 'string', length: 100 },

    // Source / origin
    inspectionId: { type: 'uuid', reference: { table: 'ops_quality_inspections', field: 'id', onDelete: 'SET NULL' } },
    goodsReceiptId: { type: 'uuid', reference: { table: 'ops_goods_receipts', field: 'id', onDelete: 'SET NULL' } },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },

    // Quantities
    qtyAffected: { type: 'decimal', precision: 18, scale: 4 },
    qtyRejected: { type: 'decimal', precision: 18, scale: 4 },
    qtyReworked: { type: 'decimal', precision: 18, scale: 4 },
    qtyScrapped: { type: 'decimal', precision: 18, scale: 4 },
    uomCode: { type: 'string', length: 20 },
    estimatedCostImpact: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // People
    reportedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reportedAt: { type: 'datetime' },
    investigatedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    qualityManagerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Containment (immediate action to prevent further damage)
    containmentAction: { type: 'text' },
    containmentAt: { type: 'datetime' },
    quarantineLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    // Root cause analysis
    rootCauseMethod: {
      type: 'enum',
      enumName: 'ops_ncr_rca_method_enum',
      enum: ['none', '5_why', 'fishbone', 'fmea', 'pareto', 'is_is_not', 'other'],
      default: 'none',
    },
    rootCause: { type: 'text' },
    rcaDocumentUrl: { type: 'string', length: 500 },

    // Disposition
    disposition: {
      type: 'enum',
      enumName: 'ops_ncr_disposition_enum',
      enum: ['pending', 'rework', 'return_to_vendor', 'scrap', 'use_as_is', 'sort_select', 'engineering_change', 'destroy'],
      default: 'pending',
    },
    dispositionNotes: { type: 'text' },
    dispositionApprovedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    dispositionApprovedAt: { type: 'datetime' },

    // Customer / vendor notifications
    customerNotified: { type: 'boolean', default: false },
    customerNotifiedAt: { type: 'datetime' },
    vendorNotified: { type: 'boolean', default: false },
    vendorNotifiedAt: { type: 'datetime' },
    debitNoteIssued: { type: 'boolean', default: false },
    debitNoteNumber: { type: 'string', length: 100 },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_ncr_state_enum',
      enum: ['draft', 'open', 'investigation', 'containment', 'resolved', 'verified', 'closed', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    occurredAt: { type: 'datetime' },
    resolvedAt: { type: 'datetime' },
    verifiedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },

    // CAPA linkage
    capaIds: { type: 'jsonb' },                                              // [correctiveActionId, ...]

    attachments: { type: 'jsonb' },
    photoUrls: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['inspectionId'] },
    { columns: ['vendorId'] },
    { columns: ['productVariantId'] },
    { columns: ['state'] },
    { columns: ['severity'] },
    { columns: ['reportedAt'] },
  ]

  static async actionOpen(ids: string[]) {
    for (const id of ids) {
      const n: any = await (this as any).findById(id)
      if (!n || n.state !== 'draft') continue
      await (this as any).update(id, { state: 'open' })
      eventBus.emit('ncr:opened', { id, ...n })
    }
    return { effect: 'reload' as const, message: `${ids.length} NCR(s) opened`, type: 'info' as const }
  }

  static async actionResolve(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const n: any = await (this as any).findById(id)
      if (!n || n.state === 'resolved') continue
      await (this as any).update(id, { state: 'resolved', resolvedAt: now })
      eventBus.emit('ncr:resolved', { id, ...n })
    }
    return { effect: 'reload' as const, message: `${ids.length} NCR(s) resolved`, type: 'success' as const }
  }

  static async actionVerify(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const n: any = await (this as any).findById(id)
      if (!n || n.state === 'verified') continue
      await (this as any).update(id, { state: 'verified', verifiedAt: now })
      eventBus.emit('ncr:verified', { id, ...n })
    }
    return { effect: 'reload' as const, message: `${ids.length} NCR(s) verified`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const n: any = await (this as any).findById(id)
      if (!n || n.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', closedAt: now })
      eventBus.emit('ncr:closed', { id, ...n })
    }
    return { effect: 'reload' as const, message: `${ids.length} NCR(s) closed`, type: 'success' as const }
  }
}
