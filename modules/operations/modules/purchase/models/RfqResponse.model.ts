import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * RFQ Response — one vendor's bid against an RFQ.
 *
 * Header carries vendor-wide commercial terms (lead time, currency,
 * payment terms, total price, validity). Line-by-line pricing lives in
 * `RfqResponseLine` rows linked to this response and to the RFQ's lines.
 *
 *   draft → submitted → shortlisted → won
 *                                  ↘ lost
 *                                  ↘ withdrawn
 */
@Model({
  tableName: 'ops_purchase_rfq_responses',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RfqResponse extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // RFQ-R/2026/0001
    rfqId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_purchase_rfqs', field: 'id', onDelete: 'CASCADE' },
    },
    vendorId: {
      type: 'uuid', required: true,
      reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' },
    },

    // Per-line bids (mirrors RfqLine rows)
    lines: { type: 'jsonb' },                                                // [{ rfqLineId, unitPrice, qty, leadDays, notes }]

    // Header totals (denormalised from line data for easy comparison)
    untaxedAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Commercial terms vendor proposes
    leadTimeDays: { type: 'integer' },
    paymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    paymentTermsText: { type: 'string', length: 200 },                       // free-text when no master record
    incoterm: { type: 'string', length: 10 },
    warrantyMonths: { type: 'integer' },

    // Validity
    quoteValidUntil: { type: 'date' },
    submittedAt: { type: 'datetime' },

    // Evaluation
    state: {
      type: 'enum',
      enumName: 'ops_purchase_rfq_response_state_enum',
      enum: ['draft', 'submitted', 'shortlisted', 'won', 'lost', 'withdrawn'],
      default: 'draft',
      required: true,
    },
    evaluationScore: { type: 'integer' },                                    // 0..100 buyer's score
    evaluationNotes: { type: 'text' },
    rejectionReason: { type: 'string', length: 500 },

    // Documents
    proposalUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['rfqId'] },
    { columns: ['vendorId'] },
    { columns: ['state'] },
    { columns: ['submittedAt'] },
  ]

  static async actionSubmit(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted', submittedAt: now })
      eventBus.emit('rfq_response:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} response(s) submitted`, type: 'info' as const }
  }

  static async actionShortlist(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'submitted') continue
      await (this as any).update(id, { state: 'shortlisted' })
      eventBus.emit('rfq_response:shortlisted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} response(s) shortlisted`, type: 'info' as const }
  }

  static async actionMarkWon(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'won') continue
      await (this as any).update(id, { state: 'won' })
      eventBus.emit('rfq_response:won', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} response(s) won`, type: 'success' as const }
  }

  static async actionMarkLost(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'lost') continue
      await (this as any).update(id, { state: 'lost' })
      eventBus.emit('rfq_response:lost', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} response(s) lost`, type: 'warning' as const }
  }
}
