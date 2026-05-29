import { BaseModel, Model } from '@buildlish/core'

/**
 * LeasePayment — an actual or scheduled cash payment under a lease.
 * Distinct from LeaseSchedule because:
 *   - schedule rows are *period-end* accruals (interest + amortization)
 *   - payment rows are *cash* events (sometimes in advance, sometimes
 *     in arrears, sometimes variable like CPI true-ups)
 *
 * One LeaseSchedule row can be settled by 0..N payments and vice versa.
 */
@Model({
  tableName: 'acc_lease_payments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeasePayment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    leaseId: { type: 'uuid', required: true, reference: { table: 'acc_leases', field: 'id', onDelete: 'CASCADE' } },
    scheduleId: { type: 'uuid', reference: { table: 'acc_lease_schedules', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 1 },
    paymentKind: {
      type: 'enum',
      enumName: 'acc_lease_payment_kind_enum',
      enum: ['scheduled', 'variable_cpi_truing', 'variable_usage', 'security_deposit', 'restoration', 'termination_penalty', 'incentive_received', 'one_off'],
      required: true,
      default: 'scheduled',
    },

    dueDate: { type: 'date', required: true },
    paidDate: { type: 'date' },

    currencyCode: { type: 'string', length: 3, required: true },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },
    amountCompany: { type: 'decimal', precision: 24, scale: 6 },

    state: {
      type: 'enum',
      enumName: 'acc_lease_payment_state_enum',
      enum: ['scheduled', 'overdue', 'paid', 'partially_paid', 'waived', 'cancelled', 'reversed'],
      required: true,
      default: 'scheduled',
    },

    // ─── Linkage to accounting payment ─────────────────────────────
    paymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },          // some leases bill via a vendor bill
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['leaseId', 'sequence'] },
    { columns: ['dueDate', 'state'] },
    { columns: ['scheduleId'] },
    { columns: ['paymentId'] },
  ]
}
