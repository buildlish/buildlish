import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Request for Quotation — sent to one or more vendors to solicit
 * competitive pricing before issuing a PO.
 *
 *   draft → sent → responses_in → awarded → po_issued → closed
 *                                        ↘ cancelled
 *
 * Vendor responses arrive as `RfqResponse` rows pointing back at this
 * RFQ. The buyer selects a winner (`actionAward`) which flips the RFQ
 * to `awarded` and emits an event that the PO-creation flow listens to.
 */
@Model({
  tableName: 'ops_purchase_rfqs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Rfq extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // RFQ/2026/0001
    title: { type: 'string', length: 200 },
    description: { type: 'text' },
    reference: { type: 'string', length: 100 },                              // internal ref

    // Source (typically a Requisition)
    requisitionId: { type: 'uuid', reference: { table: 'ops_purchase_requisitions', field: 'id', onDelete: 'SET NULL' } },
    requisitionIds: { type: 'jsonb' },                                       // for consolidated RFQs

    // Routing
    buyerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Vendor pool — who we asked
    invitedVendorIds: { type: 'jsonb' },                                     // [partnerId, ...]
    invitedCount: { type: 'integer', default: 0 },
    respondedCount: { type: 'integer', default: 0 },

    // Timeline
    issueDate: { type: 'date' },
    closingDate: { type: 'date' },                                           // submission deadline
    awardDate: { type: 'date' },
    deliveryDeadline: { type: 'date' },

    // Terms expected from vendors
    incoterm: { type: 'string', length: 10 },
    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    deliveryLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    // Award decision
    winningResponseId: { type: 'uuid', reference: { table: 'ops_purchase_rfq_responses', field: 'id', onDelete: 'SET NULL' } },
    awardJustification: { type: 'text' },                                    // why this vendor

    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_purchase_rfq_state_enum',
      enum: ['draft', 'sent', 'responses_in', 'awarded', 'po_issued', 'cancelled', 'closed'],
      default: 'draft',
      required: true,
    },
    sentAt: { type: 'datetime' },
    awardedAt: { type: 'datetime' },

    // Public response portal
    portalToken: { type: 'string', length: 100 },                            // vendors submit via /portal/rfq/{token}
    isPublic: { type: 'boolean', default: false },

    attachments: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['buyerId'] },
    { columns: ['state'] },
    { columns: ['closingDate'] },
    { columns: ['portalToken'] },
  ]

  static async actionSend(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'sent', sentAt: now })
      eventBus.emit('rfq:sent', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} RFQ(s) sent`, type: 'info' as const }
  }

  static async actionAward(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || !['sent', 'responses_in'].includes(r.state)) continue
      await (this as any).update(id, { state: 'awarded', awardedAt: now, awardDate: r.awardDate || now })
      eventBus.emit('rfq:awarded', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} RFQ(s) awarded`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'closed') continue
      await (this as any).update(id, { state: 'closed' })
      eventBus.emit('rfq:closed', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} RFQ(s) closed`, type: 'info' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('rfq:cancelled', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} RFQ(s) cancelled`, type: 'warning' as const }
  }
}
