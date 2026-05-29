import { BaseModel, Model } from '@buildlish/core'

/**
 * LeaseSchedule — per-period schedule row computed at lease commencement.
 * Each row tracks: opening liability, interest, principal, payment,
 * RoU amortization, closing liability, closing RoU.
 *
 * Recomputed on modification (the prior schedule rows are marked
 * `state='superseded'`; new rows take over from the modification date).
 */
@Model({
  tableName: 'acc_lease_schedules',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class LeaseSchedule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    leaseId: { type: 'uuid', required: true, reference: { table: 'acc_leases', field: 'id', onDelete: 'CASCADE' } },
    modificationId: { type: 'uuid', reference: { table: 'acc_lease_modifications', field: 'id', onDelete: 'SET NULL' } },     // null = original

    sequence: { type: 'integer', required: true },                                              // 1..N
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },

    scheduledDate: { type: 'date', required: true },

    // ─── Liability amortization ────────────────────────────────────
    openingLiability: { type: 'decimal', precision: 24, scale: 6 },
    interestExpense: { type: 'decimal', precision: 24, scale: 6 },
    paymentAmount: { type: 'decimal', precision: 24, scale: 6 },
    principalPayment: { type: 'decimal', precision: 24, scale: 6 },
    closingLiability: { type: 'decimal', precision: 24, scale: 6 },

    // ─── RoU asset depreciation ────────────────────────────────────
    openingRouCarrying: { type: 'decimal', precision: 24, scale: 6 },
    rouDepreciation: { type: 'decimal', precision: 24, scale: 6 },
    closingRouCarrying: { type: 'decimal', precision: 24, scale: 6 },

    currencyCode: { type: 'string', length: 3 },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_lease_schedule_state_enum',
      enum: ['scheduled', 'pending_post', 'posted', 'skipped', 'superseded', 'cancelled'],
      required: true,
      default: 'scheduled',
    },
    postedAt: { type: 'datetime' },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },          // monthly entry that books all three legs

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['leaseId', 'sequence'] },
    { columns: ['scheduledDate', 'state'] },
    { columns: ['modificationId'] },
  ]
}
