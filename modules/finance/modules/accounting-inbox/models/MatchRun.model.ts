import { BaseModel, Model } from '@buildlish/core'

/**
 * MatchRun — one sweep of the reconciliation engine. Scoped to a set
 * of source rows (a bank sync run's transactions, an inbox batch, an
 * ad-hoc user-triggered run) and produces a batch of
 * `AccMatchCandidate` rows. Referenced by
 * `MatchCandidate.matchRunId` so per-run statistics stay grouped.
 */
@Model({
  tableName: 'acc_match_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One reconciliation sweep — batch of sources, matched candidates produced, per-run stats.',
    module: 'accounting-inbox',
    nameField: 'code',
    summaryFields: ['triggerKind', 'startedAt', 'finishedAt', 'candidatesProduced', 'autoAppliedCount'],
  },
})
export class MatchRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },

    triggerKind: {
      type: 'enum',
      enumName: 'acc_match_run_trigger_kind_enum',
      enum: ['bank_sync_completed', 'inbox_item_arrived', 'invoice_posted', 'bill_posted', 'nightly_sweep', 'user_triggered', 'ai_agent_triggered', 'webhook_replayed', 'close_prep'],
      required: true,
      default: 'bank_sync_completed',
    },
    triggeredByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    triggeredByBankSyncRunId: { type: 'uuid', reference: { table: 'acc_bank_sync_runs', field: 'id', onDelete: 'SET NULL' } },
    triggeredByAiRunId: { type: 'uuid', reference: { table: 'ai_runs', field: 'id', onDelete: 'SET NULL' } },
    triggeredByAgentCode: { type: 'string', length: 100 },

    scopeSourceKind: {
      type: 'enum',
      enumName: 'acc_match_run_scope_source_kind_enum',
      enum: ['bank_feed_transactions', 'inbox_items', 'invoices', 'bills', 'payments', 'mixed'],
      required: true,
      default: 'bank_feed_transactions',
    },
    scopeFilterJson: { type: 'jsonb' },
    scopeBookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },
    scopeAccountingPeriodId: { type: 'uuid', reference: { table: 'acc_periods', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'acc_match_run_state_enum',
      enum: ['queued', 'running', 'succeeded', 'partially_succeeded', 'failed', 'cancelled'],
      required: true,
      default: 'queued',
    },
    startedAt: { type: 'datetime' },
    finishedAt: { type: 'datetime' },
    durationSeconds: { type: 'integer' },

    /** Per-run stats. */
    sourceRowsExamined: { type: 'integer', default: 0 },
    rulesEvaluated: { type: 'integer', default: 0 },
    candidatesProduced: { type: 'integer', default: 0 },
    autoAppliedCount: { type: 'integer', default: 0 },
    proposedToHumanCount: { type: 'integer', default: 0 },
    duplicatesDetectedCount: { type: 'integer', default: 0 },
    noMatchCount: { type: 'integer', default: 0 },
    aiSkillCallsCount: { type: 'integer', default: 0 },
    tokensUsed: { type: 'integer', default: 0 },
    costUsd: { type: 'decimal', precision: 12, scale: 6, default: 0 },

    errorMessage: { type: 'string', length: 1000 },
    warningsJson: { type: 'jsonb' },
    parametersJson: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'startedAt'] },
    { columns: ['triggerKind', 'startedAt'] },
    { columns: ['triggeredByBankSyncRunId'] },
    { columns: ['triggeredByAiRunId'] },
  ]
}
