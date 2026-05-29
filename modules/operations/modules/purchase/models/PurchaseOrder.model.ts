import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Purchase Order — RFQ → confirmed PO → received → billed.
 *
 * Mirrors SalesOrder's stage machine on the vendor side. 3-way matching
 * compares PO line qty/price ↔ Goods Receipt qty ↔ Vendor Bill qty/price
 * and blocks payment when the deltas exceed configured tolerances.
 */
@Model({
  tableName: 'ops_purchase_orders',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PurchaseOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // PO/2024/0001
    reference: { type: 'string', length: 100 },                              // vendor ref
    description: { type: 'text' },

    vendorId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    vendorBillId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },

    buyerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'ops_purchase_state_enum',
      enum: ['draft', 'rfq', 'rfq_sent', 'confirmed', 'received', 'billed', 'done', 'cancelled'],
      default: 'draft',
      required: true,
    },
    receiptStatus: {
      type: 'enum',
      enumName: 'ops_purchase_receipt_status_enum',
      enum: ['pending', 'partially_received', 'received'],
      default: 'pending',
    },
    billStatus: {
      type: 'enum',
      enumName: 'ops_purchase_bill_status_enum',
      enum: ['no', 'to_bill', 'partially_billed', 'billed'],
      default: 'no',
    },

    orderDate: { type: 'datetime' },
    confirmedAt: { type: 'datetime' },
    expectedDate: { type: 'date' },
    receivedAt: { type: 'datetime' },

    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    incoterm: { type: 'string', length: 10 },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['vendorId'] },
    { columns: ['state'] },
    { columns: ['buyerId'] },
    { columns: ['orderDate'] },
    { columns: ['expectedDate'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // RFQ → RFQ sent → Confirmed → Received → Billed → Done.
  // The accounting posting engine reacts to `purchase:confirmed` and
  // `purchase:received` (creates AP and inventory entries respectively).

  static async actionRequestQuote(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'rfq' })
    }
    return { effect: 'reload' as const, message: `${ids.length} RFQ(s) drafted`, type: 'info' as const }
  }

  static async actionSendRfq(ids: string[]) {
    for (const id of ids) {
      const po: any = await (this as any).findById(id)
      if (!po || !['draft', 'rfq'].includes(po.state)) continue
      await (this as any).update(id, { state: 'rfq_sent' })
      eventBus.emit('purchase:rfq_sent', { id, ...po })
    }
    return { effect: 'reload' as const, message: `${ids.length} RFQ(s) sent to vendor`, type: 'success' as const }
  }

  static async actionConfirm(ids: string[]) {
    for (const id of ids) {
      const po: any = await (this as any).findById(id)
      if (!po || !['draft', 'rfq', 'rfq_sent'].includes(po.state)) continue
      await (this as any).update(id, { state: 'confirmed', confirmedAt: new Date() })
      eventBus.emit('purchase:confirmed', { id, ...po, state: 'confirmed' })
    }
    return { effect: 'reload' as const, message: `${ids.length} PO(s) confirmed`, type: 'success' as const }
  }

  static async actionReceive(ids: string[]) {
    for (const id of ids) {
      const po: any = await (this as any).findById(id)
      if (!po || po.state !== 'confirmed') continue
      await (this as any).update(id, { state: 'received', receiptStatus: 'received', billStatus: 'to_bill', receivedAt: new Date() })
      eventBus.emit('purchase:received', { id, ...po, state: 'received' })
    }
    return { effect: 'reload' as const, message: `${ids.length} PO(s) marked received`, type: 'success' as const }
  }

  static async actionBill(ids: string[]) {
    for (const id of ids) {
      const po: any = await (this as any).findById(id)
      if (!po || !['received', 'confirmed'].includes(po.state)) continue
      await (this as any).update(id, { state: 'billed', billStatus: 'billed' })
      eventBus.emit('purchase:billed', { id, ...po })
    }
    return { effect: 'reload' as const, message: `${ids.length} PO(s) billed`, type: 'success' as const }
  }

  static async actionMarkDone(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'done' })
    }
    return { effect: 'reload' as const, message: `${ids.length} PO(s) closed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const po: any = await (this as any).findById(id)
      if (!po || po.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('purchase:cancelled', { id, ...po })
    }
    return { effect: 'reload' as const, message: `${ids.length} PO(s) cancelled`, type: 'warning' as const }
  }

  static async actionResetToDraft(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'draft', confirmedAt: null, receivedAt: null, receiptStatus: 'pending', billStatus: 'no' })
    }
    return { effect: 'reload' as const, message: `${ids.length} PO(s) reset to draft`, type: 'info' as const }
  }
}
