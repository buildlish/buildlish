import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Vendor Bill — the invoice the supplier sends us, the third leg of
 * 3-way matching (PO ↔ Goods Receipt ↔ Bill).
 *
 *   draft → submitted → matched | mismatched → approved → paid
 *                                          ↘ on_hold
 *                                          ↘ disputed
 *                                          ↘ rejected
 *
 * `matchStatus` is computed from comparison of bill lines to the
 * underlying PO lines and goods-receipt lines. `mismatched` blocks
 * approval until a buyer adjusts or accepts the variance.
 */
@Model({
  tableName: 'ops_vendor_bills',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class VendorBill extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 100, unique: true },     // BILL/2026/0001
    vendorReference: { type: 'string', length: 100 },                        // vendor's invoice #
    description: { type: 'text' },

    // Parties
    vendorId: {
      type: 'uuid', required: true,
      reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' },
    },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Source documents
    purchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },
    purchaseOrderIds: { type: 'jsonb' },                                     // consolidated bills against multiple POs
    goodsReceiptIds: { type: 'jsonb' },

    // Dates
    billDate: { type: 'date' },
    dueDate: { type: 'date' },
    receivedAt: { type: 'datetime' },                                        // when bill landed in our inbox
    paidAt: { type: 'datetime' },

    // Totals
    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    paidAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    dueAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    withholdingAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },

    // Commercial terms (snapshot from vendor)
    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    paymentTermsText: { type: 'string', length: 200 },
    bankAccountIban: { type: 'string', length: 60 },

    // 3-way match
    matchStatus: {
      type: 'enum',
      enumName: 'ops_vendor_bill_match_status_enum',
      enum: ['unmatched', 'partially_matched', 'matched', 'over_billed', 'under_received', 'mismatched'],
      default: 'unmatched',
    },
    matchVariance: { type: 'decimal', precision: 18, scale: 4 },
    matchedAt: { type: 'datetime' },
    matchExceptions: { type: 'jsonb' },                                      // [{ line, type, expected, actual }]

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_vendor_bill_state_enum',
      enum: ['draft', 'submitted', 'on_hold', 'disputed', 'approved', 'paid', 'partially_paid', 'cancelled', 'rejected'],
      default: 'draft',
      required: true,
    },
    approverId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    disputeReason: { type: 'string', length: 500 },

    // OCR / inbox metadata
    source: {
      type: 'enum',
      enumName: 'ops_vendor_bill_source_enum',
      enum: ['manual', 'email', 'upload', 'edi', 'api', 'portal'],
      default: 'manual',
    },
    sourceMessageId: { type: 'string', length: 200 },                        // email message-id when source=email
    aiExtracted: { type: 'boolean', default: false },
    aiConfidence: { type: 'integer' },                                       // 0..100

    // Documents
    pdfUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['vendorId'] },
    { columns: ['purchaseOrderId'] },
    { columns: ['state'] },
    { columns: ['matchStatus'] },
    { columns: ['dueDate'] },
    { columns: ['billDate'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted' })
      eventBus.emit('vendor_bill:submitted', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bill(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'approved') continue
      await (this as any).update(id, { state: 'approved', approvedAt: now })
      eventBus.emit('vendor_bill:approved', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bill(s) approved`, type: 'success' as const }
  }

  static async actionHold(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b) continue
      await (this as any).update(id, { state: 'on_hold' })
      eventBus.emit('vendor_bill:on_hold', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bill(s) placed on hold`, type: 'warning' as const }
  }

  static async actionDispute(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b) continue
      await (this as any).update(id, { state: 'disputed' })
      eventBus.emit('vendor_bill:disputed', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bill(s) disputed`, type: 'danger' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'paid') continue
      await (this as any).update(id, { state: 'paid', paidAt: now, paidAmount: b.totalAmount, dueAmount: 0 })
      eventBus.emit('vendor_bill:paid', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bill(s) marked paid`, type: 'success' as const }
  }
}
