import { BaseModel, Model } from '@buildlish/core'

/**
 * CloseException — any anomaly discovered during a close that needs a
 * decision: unreconciled bank lines, unbalanced intercompany, unapproved
 * accruals, suspense balances, journal entries posted to closed periods.
 *
 *   - Severity drives whether the close can advance.
 *   - `resolutionKind` captures *how* it was resolved (adjusted /
 *     accepted / deferred / waived) for next-close learning.
 */
@Model({
  tableName: 'acc_close_exceptions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CloseException extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'acc_close_runs', field: 'id', onDelete: 'CASCADE' } },
    taskId: { type: 'uuid', reference: { table: 'acc_close_tasks', field: 'id', onDelete: 'SET NULL' } },

    exceptionKind: {
      type: 'enum',
      enumName: 'acc_close_exception_kind_enum',
      enum: ['unreconciled_bank', 'intercompany_imbalance', 'suspense_balance', 'unapproved_accrual', 'late_invoice', 'unposted_depreciation', 'fx_revaluation_pending', 'budget_variance', 'audit_finding', 'data_quality', 'other'],
      required: true,
    },
    severity: {
      type: 'enum',
      enumName: 'acc_close_exception_severity_enum',
      enum: ['info', 'warning', 'error', 'critical'],
      required: true,
      default: 'warning',
    },
    isBlocking: { type: 'boolean', default: false },

    summary: { type: 'string', required: true, length: 300 },
    detail: { type: 'text' },
    amount: { type: 'decimal', precision: 24, scale: 6 },
    currencyCode: { type: 'string', length: 3 },

    relatedModel: { type: 'string', length: 100 },
    relatedRecordId: { type: 'uuid' },
    relatedRecordIds: { type: 'jsonb' },

    // ─── Resolution ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_close_exception_state_enum',
      enum: ['open', 'investigating', 'awaiting_evidence', 'resolved', 'waived', 'deferred', 'cancelled'],
      required: true,
      default: 'open',
    },
    resolutionKind: {
      type: 'enum',
      enumName: 'acc_close_exception_resolution_enum',
      enum: ['none', 'adjustment_posted', 'accepted_as_is', 'deferred_next_period', 'waived_by_approval', 'data_corrected', 'duplicate', 'false_positive'],
      default: 'none',
    },
    resolutionNote: { type: 'text' },
    resolutionJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    assignedToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    resolvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    resolvedAt: { type: 'datetime' },
    approvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['runId', 'state'] },
    { columns: ['exceptionKind', 'severity'] },
    { columns: ['assignedToUserId', 'state'] },
    { columns: ['relatedModel', 'relatedRecordId'] },
  ]
}
