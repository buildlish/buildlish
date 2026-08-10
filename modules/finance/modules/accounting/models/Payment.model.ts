import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Payment — money in or out, with line-by-line allocation to invoices.
 *
 * `direction`:
 *   inbound  → customer paying us (Dr Bank / Cr AR)
 *   outbound → us paying a vendor (Dr AP / Cr Bank)
 *   internal → between our own accounts (transfer)
 *
 * A payment can be:
 *   - fully allocated (sum of allocations == amount)
 *   - partially allocated (rest sits in AR/AP suspense — unapplied)
 *   - unallocated (entire amount goes to suspense — "On Account")
 *
 * Bank reconciliation later matches BankStatementLine ↔ Payment by
 * amount + counterparty + date window. AI auto-categorisation can
 * suggest a Payment for an unmatched statement line.
 */
@Model({
  tableName: 'acc_payments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Payment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ────────────────────────────────────────────────────
    name: { type: 'string', required: true, length: 100, unique: true },   // PAY/2026/0001
    reference: { type: 'string', length: 200 },                            // bank ref / cheque no
    description: { type: 'text' },

    direction: {
      type: 'enum',
      enumName: 'acc_payment_direction_enum',
      enum: ['inbound', 'outbound', 'internal'],
      required: true,
    },

    // ── Parties ─────────────────────────────────────────────────────
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    partnerType: {
      type: 'enum',
      enumName: 'acc_payment_partner_type_enum',
      enum: ['customer', 'vendor', 'employee', 'other'],
    },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ── Money ───────────────────────────────────────────────────────
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    currencyCode: { type: 'string', required: true, length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    fxRate: { type: 'decimal', precision: 18, scale: 8 },
    amountCompany: { type: 'decimal', precision: 24, scale: 6 },

    // Sum of allocations (denormalised)
    allocatedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    unappliedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ── Method ──────────────────────────────────────────────────────
    method: {
      type: 'enum',
      enumName: 'acc_payment_method_enum',
      enum: ['cash', 'bank', 'card', 'cheque', 'wire', 'ach', 'sepa', 'crypto', 'other'],
      required: true,
      default: 'bank',
    },

    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'RESTRICT' } },
    journalCode: { type: 'string', length: 20 },                           // denorm for fast lookup
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },                                       // bound bank account on the journal
    chequeNumber: { type: 'string', length: 60 },
    chequeImageUrl: { type: 'string', length: 500 },

    // For internal transfers — destination journal/account
    destinationJournalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ── Dates ───────────────────────────────────────────────────────
    paymentDate: { type: 'date', required: true },
    valueDate: { type: 'date' },                                            // when funds become available
    accountingDate: { type: 'date' },

    // ── Lifecycle ───────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_payment_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'posted', 'reconciled', 'cancelled', 'rejected'],
      default: 'draft',
      required: true,
    },

    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    postedAt: { type: 'datetime' },
    postedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Bank reconciliation ────────────────────────────────────────
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'SET NULL' } },                                  // when matched
    reconciledAt: { type: 'datetime' },

    // ── Withholding (for vendor payments) ──────────────────────────
    withholdingAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    withholdingRate: { type: 'decimal', precision: 6, scale: 3 },

    // ── Payment processor (for online payments) ────────────────────
    processorCode: { type: 'string', length: 60 },                          // 'stripe' / 'paypal' / 'tap'
    processorTxnId: { type: 'string', length: 200 },
    processorFee: { type: 'decimal', precision: 24, scale: 6 },             // routed to bank_fees expense
    processorPayload: { type: 'jsonb' },

    // ── Analytic / custom ──────────────────────────────────────────
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },

    // ── AI ─────────────────────────────────────────────────────────
    aiSuggestedAllocations: { type: 'jsonb' },                              // [{ invoiceId, amount, confidence }]
    aiAnomalyScore: { type: 'decimal', precision: 5, scale: 2 },

    customerNote: { type: 'text' },
    internalNote: { type: 'text' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['direction'] },
    { columns: ['partnerId'] },
    { columns: ['state'] },
    { columns: ['paymentDate'] },
    { columns: ['journalId'] },
    { columns: ['bankStatementLineId'] },
    { columns: ['processorTxnId'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // draft → pending_approval → approved → posted → reconciled.
  // `payment:received` / `payment:sent` events drive the posting engine.

  static async actionSubmitForApproval(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'pending_approval' })
    return { effect: 'reload' as const, message: `${ids.length} payment(s) submitted for approval`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'approved' })
    return { effect: 'reload' as const, message: `${ids.length} payment(s) approved`, type: 'success' as const }
  }

  static async actionPost(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || !['draft', 'pending_approval', 'approved'].includes(p.state)) continue
      await (this as any).update(id, { state: 'posted', postedAt: new Date() })
      const eventName = p.direction === 'inbound' ? 'payment:received' : 'payment:sent'
      eventBus.emit(eventName, { id, ...p, state: 'posted' })
    }
    return { effect: 'reload' as const, message: `${ids.length} payment(s) posted`, type: 'success' as const }
  }

  static async actionReconcile(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'reconciled', reconciledAt: new Date() })
      eventBus.emit('payment:reconciled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} payment(s) reconciled`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'rejected' })
    return { effect: 'reload' as const, message: `${ids.length} payment(s) rejected`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('payment:cancelled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} payment(s) cancelled`, type: 'warning' as const }
  }
}
