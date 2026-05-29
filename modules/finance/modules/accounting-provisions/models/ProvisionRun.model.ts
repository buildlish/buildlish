import { BaseModel, Model } from '@buildlish/core'

/**
 * ProvisionRun — one scheduled execution of a ProvisionTemplate (or a
 * batch of templates) that creates / updates ProvisionMovement rows
 * for a period.
 */
@Model({
  tableName: 'acc_provision_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProvisionRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    runKind: {
      type: 'enum',
      enumName: 'acc_provision_run_kind_enum',
      enum: ['period_close', 'event_triggered', 'on_demand', 'reversal_run', 'true_up'],
      required: true,
      default: 'period_close',
    },

    templateIds: { type: 'jsonb' },                                              // [ProvisionTemplate ids in scope]
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },
    asOfDate: { type: 'date', required: true },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'acc_provision_run_state_enum',
      enum: ['queued', 'computing', 'ready_for_review', 'awaiting_approval', 'posted', 'failed', 'reversed', 'cancelled'],
      required: true,
      default: 'queued',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    postedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },

    // ─── Outcome ───────────────────────────────────────────────────
    provisionsTouched: { type: 'integer', default: 0 },
    movementsCreated: { type: 'integer', default: 0 },
    totalAdditionAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalUtilisationAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalReleaseAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    journalEntryIds: { type: 'jsonb' },                                          // [JE ids posted]

    errorMessage: { type: 'string', length: 2000 },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'asOfDate'] },
    { columns: ['periodId'] },
  ]
}
