import { BaseModel, Model } from '@buildlish/core'

/**
 * Payment Allocation — links a Payment to a specific Invoice / Schedule
 * Line, recording how much of the payment cleared which obligation.
 *
 * Multi-allocation example: a $1,500 customer payment clearing:
 *   - Invoice INV/2026/0042 — $1,000
 *   - Invoice INV/2026/0048 — $400
 *   - leftover $100 → unappliedAmount on the payment (credit on account)
 *
 * Cash discount: when the allocation completes the schedule line BEFORE
 * the cash-discount expiry, the engine posts the discount diff to
 * `cash_discount_given` (sales) or `cash_discount_taken` (purchase).
 */
@Model({
  tableName: 'acc_payment_allocations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentAllocation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    paymentId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_payments', field: 'id', onDelete: 'CASCADE' },
    },

    // Target — either an invoice (and optionally a specific schedule line) OR an offsetting journal line
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'CASCADE' } },
    scheduleLineId: { type: 'uuid', reference: { table: 'acc_payment_schedule_lines', field: 'id', onDelete: 'CASCADE' } },
    offsetJournalLineId: { type: 'uuid', reference: { table: 'acc_journal_lines', field: 'id', onDelete: 'SET NULL' } },                                  // for direct GL line offsets (advances, deposits)

    sequence: { type: 'integer', default: 10 },

    // ── Amounts ─────────────────────────────────────────────────────
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },   // applied amount in payment currency
    currencyCode: { type: 'string', length: 3 },

    // FX gain/loss when invoice + payment are in different currencies
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    fxGainLoss: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // Cash discount taken/given on this allocation
    cashDiscountAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // Reversal of an earlier allocation (write-off)
    reversesId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    // Audit
    allocatedAt: { type: 'datetime' },
    allocatedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['paymentId'] },
    { columns: ['invoiceId'] },
    { columns: ['scheduleLineId'] },
    { columns: ['offsetJournalLineId'] },
  ]
}
