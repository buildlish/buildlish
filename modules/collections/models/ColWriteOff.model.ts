import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * ColWriteOff — proposal & approval record for writing off an
 * uncollectible balance. Goes through review → CFO approval → posting
 * to bad-debt expense. The journal posting itself lives in accounting;
 * this row is the authorisation trail.
 */
@Model({ tableName: 'col_write_offs', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ColWriteOff extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    caseId: { type: 'uuid', required: true, reference: { table: 'col_cases', field: 'id', onDelete: 'CASCADE' } },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    amount: { type: 'decimal', required: true, precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    reason: {
      type: 'enum', enumName: 'col_write_off_reason_enum',
      enum: ['uncollectible', 'customer_insolvent', 'customer_deceased', 'statute_barred', 'agency_recovery_exhausted', 'goodwill_gesture', 'duplicate_invoice', 'pricing_error', 'service_dispute_concession', 'small_balance_threshold', 'other'],
      required: true, default: 'uncollectible',
    },
    badDebtExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    state: {
      type: 'enum', enumName: 'col_write_off_state_enum',
      enum: ['proposed', 'pending_approval', 'approved', 'rejected', 'posted', 'reversed'],
      required: true, default: 'proposed',
    },
    proposedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    proposedAt: { type: 'datetime', required: true, default: 'NOW()' },
    approvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    rejectedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    rejectedAt: { type: 'datetime' },
    rejectionReason: { type: 'string', length: 500 },
    postedAt: { type: 'datetime' },
    reversedAt: { type: 'datetime' },
    reversalReason: { type: 'string', length: 500 },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['caseId', 'state'] },
    { columns: ['state', 'proposedAt'] },
    { columns: ['customerContactId'] },
  ]

  static async actionApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'approved', approvedAt: now })
      eventBus.emit('collections:write_off_approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} write-off(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'rejected', rejectedAt: now, rejectionReason: reason })
      eventBus.emit('collections:write_off_rejected', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} write-off(s) rejected`, type: 'warning' as const }
  }
}
