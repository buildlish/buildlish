import { BaseModel, Model } from '@buildlish/core'

/**
 * CloseRun — one attempt to close a specific period (or fiscal year).
 * The run is "the close" — it has a lifecycle, owners, gates, and the
 * eventual hard-close timestamp that locks postings.
 *
 *   - `state` walks draft → in_progress → ready_for_review → reviewed →
 *     soft_closed → hard_closed. Posting backdating is allowed up to
 *     `soft_closed`; blocked at `hard_closed`.
 *   - Reopening creates a `reopenedRunId` chain so audit can trace
 *     every state change. Never delete.
 */
@Model({
  tableName: 'acc_close_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CloseRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // CLOSE-2026-03
    name: { type: 'string', length: 200 },

    periodId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'RESTRICT' } },
    fiscalYearId: { type: 'uuid', reference: { table: 'acc_fiscal_years', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    closeKind: {
      type: 'enum',
      enumName: 'acc_close_run_kind_enum',
      enum: ['month_end', 'quarter_end', 'year_end', 'soft_close', 'cutover', 'remediation'],
      required: true,
      default: 'month_end',
    },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_close_run_state_enum',
      enum: ['draft', 'in_progress', 'paused', 'ready_for_review', 'reviewed', 'soft_closed', 'hard_closed', 'reopened', 'cancelled'],
      required: true,
      default: 'draft',
    },
    targetCloseDate: { type: 'date' },
    startedAt: { type: 'datetime' },
    softClosedAt: { type: 'datetime' },
    hardClosedAt: { type: 'datetime' },
    reopenedAt: { type: 'datetime' },
    reopenedRunId: { type: 'uuid', reference: { table: 'acc_close_runs', field: 'id', onDelete: 'SET NULL' } },

    // ─── Ownership ──────────────────────────────────────────────────
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    softClosedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    hardClosedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    signOffSignatureRef: { type: 'string', length: 200 },                        // optional digital signature

    // ─── Progress (cached) ──────────────────────────────────────────
    totalTasks: { type: 'integer', default: 0 },
    tasksCompleted: { type: 'integer', default: 0 },
    tasksBlocking: { type: 'integer', default: 0 },
    tasksOverdue: { type: 'integer', default: 0 },
    exceptionsOpen: { type: 'integer', default: 0 },
    progressPct: { type: 'decimal', precision: 5, scale: 2, default: '0' },

    // ─── Period snapshot at hard close ──────────────────────────────
    snapshotMetrics: { type: 'jsonb' },                                          // {revenue, expenses, netIncome, …}
    finalReportRefs: { type: 'jsonb' },                                          // [{kind, url, hash}]

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['periodId'] },
    { columns: ['state', 'targetCloseDate'] },
    { columns: ['fiscalYearId'] },
    { columns: ['companyId', 'state'] },
  ]
}
