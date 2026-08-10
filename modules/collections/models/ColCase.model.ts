import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * ColCase — one open collection effort. Usually scoped to a single
 * overdue invoice; sometimes to a customer's full overdue balance for
 * negotiated batched recovery. Carries the assigned collector, current
 * dunning stage, escalation level, and resolution outcome.
 */
@Model({ tableName: 'col_cases', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ColCase extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    customerContactId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    customerName: { type: 'string', length: 200 },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    invoiceNumber: { type: 'string', length: 60 },
    invoiceDueDate: { type: 'date' },
    invoiceIssuedDate: { type: 'date' },
    policyId: { type: 'uuid', reference: { table: 'col_dunning_policies', field: 'id', onDelete: 'SET NULL' } },
    scope: {
      type: 'enum', enumName: 'col_case_scope_enum',
      enum: ['single_invoice', 'customer_total', 'invoice_set'],
      required: true, default: 'single_invoice',
    },
    bundledInvoiceIdsJson: { type: 'jsonb' },
    state: {
      type: 'enum', enumName: 'col_case_state_enum',
      enum: ['open', 'in_progress', 'awaiting_customer', 'in_payment_plan', 'promise_to_pay_active', 'disputed', 'paused_for_review', 'paid_in_full', 'partially_paid', 'written_off', 'sent_to_collections_agency', 'in_legal', 'closed_no_recovery', 'closed_paid'],
      required: true, default: 'open',
    },
    riskLevel: {
      type: 'enum', enumName: 'col_case_risk_level_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    dunningStageReached: { type: 'integer', default: 0 },
    nextActionDueAt: { type: 'datetime' },
    lastContactedAt: { type: 'datetime' },
    contactAttemptsCount: { type: 'integer', default: 0 },
    daysPastDue: { type: 'integer', default: 0 },
    originalAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    paidAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    outstandingAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    interestAccruedAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    feesChargedAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    writtenOffAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    assignedUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    assignedTeamCode: { type: 'string', length: 60 },
    customerOnCreditHold: { type: 'boolean', default: false },
    customerCreditHoldSince: { type: 'datetime' },
    referredToAgencyAt: { type: 'datetime' },
    referredToLegalAt: { type: 'datetime' },
    disputeReason: { type: 'string', length: 500 },
    resolutionOutcome: { type: 'string', length: 500 },
    closedAt: { type: 'datetime' },
    helpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    tags: { type: 'tags' },
    internalNotes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['customerContactId', 'state'] },
    { columns: ['invoiceId'] },
    { columns: ['state', 'daysPastDue'] },
    { columns: ['assignedUserId', 'state'] },
    { columns: ['nextActionDueAt'] },
  ]

  static async actionPlaceOnCreditHold(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { customerOnCreditHold: true, customerCreditHoldSince: now })
      eventBus.emit('collections:credit_hold_placed', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} customer(s) placed on credit hold`, type: 'warning' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'paid_in_full', closedAt: now })
      eventBus.emit('collections:case_paid', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} case(s) marked paid`, type: 'success' as const }
  }

  static async actionReferToAgency(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'sent_to_collections_agency', referredToAgencyAt: now })
      eventBus.emit('collections:referred_to_agency', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} case(s) referred to agency`, type: 'info' as const }
  }
}
