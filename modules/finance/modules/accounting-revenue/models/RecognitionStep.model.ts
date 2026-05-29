import { BaseModel, Model } from '@buildlish/core'

/**
 * RecognitionStep — one revenue-recognition entry: "On 2026-04-30,
 * recognize $1,000 of obligation X under schedule Y". Generated up
 * front; posts to the GL when `scheduledDate` passes (or on milestone
 * acknowledgement / usage report).
 */
@Model({
  tableName: 'acc_recognition_steps',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class RecognitionStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    scheduleId: { type: 'uuid', required: true, reference: { table: 'acc_recognition_schedules', field: 'id', onDelete: 'CASCADE' } },
    obligationId: { type: 'uuid', required: true, reference: { table: 'acc_performance_obligations', field: 'id', onDelete: 'CASCADE' } },
    contractId: { type: 'uuid', required: true, reference: { table: 'acc_revenue_contracts', field: 'id', onDelete: 'CASCADE' } },

    sequence: { type: 'integer', required: true },
    stepKind: {
      type: 'enum',
      enumName: 'acc_recognition_step_kind_enum',
      enum: ['regular', 'prorated_first', 'prorated_last', 'catchup', 'milestone', 'usage', 'correction', 'modification_truing'],
      required: true,
      default: 'regular',
    },

    scheduledDate: { type: 'date', required: true },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },

    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },                       // amount to recognize
    cumulativeRecognized: { type: 'decimal', precision: 24, scale: 6 },
    remainingDeferred: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Posting ────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_recognition_step_state_enum',
      enum: ['scheduled', 'pending_post', 'posted', 'skipped', 'cancelled', 'reversed', 'awaiting_milestone'],
      required: true,
      default: 'scheduled',
    },
    postedAt: { type: 'datetime' },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    reversedByStepId: { type: 'uuid', reference: { table: 'acc_recognition_steps', field: 'id', onDelete: 'SET NULL' } },

    // For milestone / usage
    triggerEvidence: { type: 'jsonb' },                                                          // {milestoneName, completedAt} or {usageReading}

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['scheduleId', 'sequence'] },
    { columns: ['obligationId'] },
    { columns: ['contractId'] },
    { columns: ['scheduledDate', 'state'] },
    { columns: ['journalEntryId'] },
  ]
}
