import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Invoice — the legal financial document for AR/AP.
 *
 * One model covers six related document types via `documentType`:
 *
 *   sales_invoice    — customer invoice (Dr AR / Cr Revenue)
 *   credit_note      — customer refund / allowance (reverse of sales_invoice)
 *   debit_note       — additional charge to customer (re-invoice for missed items)
 *   vendor_bill      — supplier bill (Dr Expense/Inventory / Cr AP)
 *   vendor_credit    — supplier refund / rebate
 *   vendor_debit     — additional charge from supplier
 *
 * Why one model not six: most fields are identical, and posting rules
 * differ only by sign + journal. Keeping it unified means:
 *   - one set of views, one set of UIs, one set of reports
 *   - reversals are just type+sign-flipped copies
 *   - 3-way matching (PO → receipt → bill) is a single FK on the bill
 *
 * Aged AR/AP reports query `state IN ('open', 'partial')`
 * grouped by `documentType + partnerId`.
 */
@Model({
  tableName: 'acc_invoices',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Invoice extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ────────────────────────────────────────────────────
    name: { type: 'string', required: true, length: 100, unique: true },   // INV/2026/0001
    reference: { type: 'string', length: 200 },                            // partner's PO ref / vendor invoice no
    description: { type: 'text' },

    documentType: {
      type: 'enum',
      enumName: 'acc_invoice_document_type_enum',
      enum: ['sales_invoice', 'credit_note', 'debit_note', 'vendor_bill', 'vendor_credit', 'vendor_debit'],
      required: true,
    },

    // ── Parties ─────────────────────────────────────────────────────
    partnerId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    partnerInvoiceId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },                                    // bill-to / remit-to
    partnerShippingId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    salespersonId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    buyerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Dates ───────────────────────────────────────────────────────
    invoiceDate: { type: 'date', required: true },
    dueDate: { type: 'date' },
    accountingDate: { type: 'date' },                                       // posting date (often = invoiceDate)
    deliveryDate: { type: 'date' },

    // ── Lifecycle ───────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_invoice_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'sent', 'open', 'partial', 'paid', 'overdue', 'cancelled', 'reversed'],
      default: 'draft',
      required: true,
    },

    // Posted journal entry (set when state moves to 'open')
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },
    journalCode: { type: 'string', length: 20 },                            // denorm for fast lookup
    postedAt: { type: 'datetime' },
    postedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Money ───────────────────────────────────────────────────────
    currencyCode: { type: 'string', required: true, length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    untaxedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    taxAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    paidAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    dueAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    discountAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // Same in company currency (filled at post time)
    totalAmountCompany: { type: 'decimal', precision: 24, scale: 6 },

    // ── Terms / tax ─────────────────────────────────────────────────
    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    fiscalPositionId: { type: 'uuid', reference: { table: 'acc_fiscal_positions', field: 'id', onDelete: 'SET NULL' } },

    // Cash discount (when paid early per terms)
    earlyDiscountDate: { type: 'date' },
    earlyDiscountAmount: { type: 'decimal', precision: 24, scale: 6 },

    // ── Linkage ─────────────────────────────────────────────────────
    sourceModel: { type: 'string', length: 100 },                           // 'ops_sales_orders', 'ops_purchase_orders'
    sourceRecordId: { type: 'uuid' },
    sourceReference: { type: 'string', length: 100 },

    reversesId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },                                           // CN reverses original invoice
    reversedById: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },                                         // original invoice this CN cancelled

    // 3-way matching (vendor bill ↔ purchase order ↔ goods receipt)
    purchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },
    receiptId: { type: 'uuid', reference: { table: 'ops_stock_entries', field: 'id', onDelete: 'SET NULL' } },
    matchStatus: {
      type: 'enum',
      enumName: 'acc_invoice_match_enum',
      enum: ['unmatched', 'matched', 'mismatch_qty', 'mismatch_price', 'mismatch_both', 'override'],
      default: 'unmatched',
    },

    // ── Delivery / customer-facing ─────────────────────────────────
    sentAt: { type: 'datetime' },
    sentVia: { type: 'string', length: 60 },                                // 'email' | 'portal' | 'post' | 'einvoice'
    sentTo: { type: 'jsonb' },                                              // [{name, email, role, sentAt, openedAt}]
    customerNote: { type: 'text' },
    internalNote: { type: 'text' },
    pdfUrl: { type: 'string', length: 500 },
    portalAccessToken: { type: 'string', length: 100 },

    // Public share (Midday-style — token URL + view tracking)
    publicToken: { type: 'string', length: 100, unique: true },             // unguessable token in URL
    publicShortLink: { type: 'string', length: 60 },                        // /i/AB12CD
    publicUrl: { type: 'string', length: 500 },                             // canonical share URL
    publicShareEnabled: { type: 'boolean', default: false },
    publicShareExpiresAt: { type: 'datetime' },
    viewedAt: { type: 'datetime' },                                         // first view
    lastViewedAt: { type: 'datetime' },
    viewCount: { type: 'integer', default: 0 },
    downloadCount: { type: 'integer', default: 0 },
    payOnlineEnabled: { type: 'boolean', default: false },
    payOnlineProvider: { type: 'string', length: 60 },                      // 'stripe' | 'moyasar' | 'hyperpay' | …

    // ── E-invoicing ────────────────────────────────────────────────
    einvoiceFormat: { type: 'string', length: 30 },                         // 'zatca' | 'peppol' | 'fatturapa'
    einvoiceStatus: {
      type: 'enum',
      enumName: 'acc_einvoice_status_enum',
      enum: ['not_required', 'pending', 'submitted', 'cleared', 'rejected'],
      default: 'not_required',
    },
    einvoiceUuid: { type: 'string', length: 100 },                          // government-assigned id (ZATCA UUID)
    einvoiceQr: { type: 'text' },                                           // base64 QR payload
    einvoiceXmlUrl: { type: 'string', length: 500 },

    // ── Withholding ────────────────────────────────────────────────
    withholdingAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    withholdingRate: { type: 'decimal', precision: 6, scale: 3 },

    // ── Analytic + custom ──────────────────────────────────────────
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },

    // ── AI ─────────────────────────────────────────────────────────
    aiAnomalyScore: { type: 'decimal', precision: 5, scale: 2 },
    aiDuplicateOfId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },                                      // detected duplicate bill warning
    aiSuggestedAccountIds: { type: 'jsonb' },                               // per-line account suggestions
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['documentType'] },
    { columns: ['partnerId'] },
    { columns: ['state'] },
    { columns: ['invoiceDate'] },
    { columns: ['dueDate'] },
    { columns: ['companyId', 'state'] },
    { columns: ['journalEntryId'] },
    { columns: ['purchaseOrderId'] },
    { columns: ['receiptId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['reversesId'] },
    { columns: ['einvoiceUuid'] },
    { columns: ['publicToken'], unique: true },
    { columns: ['publicShortLink'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // draft → pending_approval → approved → sent → open → (partial → paid) | overdue
  //                                                ↘ cancelled / reversed
  // The posting engine's `invoice:posted` rule generates the journal entry
  // (AR/Revenue/Tax for sales; AP/Expense/Tax for vendor bills).

  static async actionSubmitForApproval(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'pending_approval' })
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) submitted for approval`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'approved' })
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) approved`, type: 'success' as const }
  }

  static async actionPost(ids: string[]) {
    for (const id of ids) {
      const inv: any = await (this as any).findById(id)
      if (!inv || !['draft', 'pending_approval', 'approved'].includes(inv.state)) continue
      await (this as any).update(id, { state: 'open', postedAt: new Date(), dueAmount: inv.totalAmount })
      eventBus.emit('invoice:posted', { id, ...inv, state: 'open' })
    }
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) posted`, type: 'success' as const }
  }

  static async actionSend(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { sentAt: new Date(), sentVia: 'email' })
      eventBus.emit('invoice:sent', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) sent`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const inv: any = await (this as any).findById(id)
      if (!inv) continue
      await (this as any).update(id, { state: 'paid', paidAmount: inv.totalAmount, dueAmount: 0 })
      eventBus.emit('invoice:paid', { id, ...inv })
    }
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) marked paid`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('invoice:cancelled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) cancelled`, type: 'warning' as const }
  }

  static async actionReverse(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'reversed' })
      eventBus.emit('invoice:reversed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) reversed`, type: 'warning' as const }
  }

  static async actionResetToDraft(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'draft', postedAt: null, sentAt: null })
    }
    return { effect: 'reload' as const, message: `${ids.length} invoice(s) reset to draft`, type: 'info' as const }
  }
}
