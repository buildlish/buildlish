import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Purchase Requisition — internal demand signal raised by a department
 * before procurement officially solicits quotes.
 *
 *   draft → submitted → approved → rfq_issued → po_issued → closed
 *                                ↘ rejected
 *                                ↘ cancelled
 *
 * Multiple requisitions can be consolidated into one RFQ when buying
 * the same items from the same vendor pool.
 */
@Model({
  tableName: 'ops_purchase_requisitions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PurchaseRequisition extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // PR/2026/0001
    reference: { type: 'string', length: 100 },
    description: { type: 'text' },

    // Who's asking
    requesterId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid' },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // What
    items: { type: 'jsonb' },                                                // [{ variantId, qty, uom, justification }]
    estimatedAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // When
    requestDate: { type: 'date' },
    requiredByDate: { type: 'date' },

    // Priority
    priority: {
      type: 'enum',
      enumName: 'ops_purchase_requisition_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },

    // Workflow
    state: {
      type: 'enum',
      enumName: 'ops_purchase_requisition_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'rfq_issued', 'po_issued', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    approverId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    rejectionReason: { type: 'string', length: 500 },

    // Linkage downstream
    rfqId: { type: 'uuid', reference: { table: 'ops_purchase_rfqs', field: 'id', onDelete: 'SET NULL' } },
    purchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },

    attachments: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['requesterId'] },
    { columns: ['departmentId'] },
    { columns: ['state'] },
    { columns: ['requiredByDate'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted' })
      eventBus.emit('purchase_requisition:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'submitted') continue
      await (this as any).update(id, { state: 'approved', approvedAt: now })
      eventBus.emit('purchase_requisition:approved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('purchase_requisition:rejected', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) rejected`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('purchase_requisition:cancelled', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) cancelled`, type: 'info' as const }
  }
}
