import { BaseModel, Model } from '@buildlish/core'

/**
 * DebtSchedule — per-period amortization row. Generated at facility
 * close (or modification); each row records the opening balance,
 * interest accrual, principal payment, closing balance.
 */
@Model({
  tableName: 'acc_debt_schedules',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class DebtSchedule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    instrumentId: { type: 'uuid', required: true, reference: { table: 'acc_debt_instruments', field: 'id', onDelete: 'CASCADE' } },
    modificationId: { type: 'uuid', reference: { table: 'acc_debt_modifications', field: 'id', onDelete: 'SET NULL' } },
    sequence: { type: 'integer', required: true },

    periodStartDate: { type: 'date', required: true },
    periodEndDate: { type: 'date', required: true },
    dueDate: { type: 'date', required: true },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },

    // ─── Period economics ─────────────────────────────────────────
    openingPrincipal: { type: 'decimal', precision: 24, scale: 6 },
    interestRatePct: { type: 'decimal', precision: 9, scale: 4 },
    daysInPeriod: { type: 'integer' },
    interestAccrued: { type: 'decimal', precision: 24, scale: 6 },
    principalPayment: { type: 'decimal', precision: 24, scale: 6 },
    interestPayment: { type: 'decimal', precision: 24, scale: 6 },
    feePayment: { type: 'decimal', precision: 24, scale: 6 },
    totalPayment: { type: 'decimal', precision: 24, scale: 6 },
    closingPrincipal: { type: 'decimal', precision: 24, scale: 6 },
    currencyCode: { type: 'string', length: 3 },

    // ─── Posting ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_debt_schedule_state_enum',
      enum: ['scheduled', 'pending_post', 'posted', 'paid', 'skipped', 'superseded', 'cancelled'],
      required: true,
      default: 'scheduled',
    },
    accrualJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    paymentJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    paidAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    paidAt: { type: 'datetime' },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['instrumentId', 'sequence'] },
    { columns: ['dueDate', 'state'] },
    { columns: ['state'] },
  ]
}
