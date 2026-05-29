import { BaseModel, Model } from '@buildlish/core'

/**
 * MatchRun — one execution of the auto-reconciliation engine across a
 * batch of bank statement lines and/or open journal lines.
 *
 * Records *what the engine tried*, not just what stuck. That history
 * powers:
 *   - Feedback loop (if a human reverted N matches from rule X, lower
 *     its confidence next time)
 *   - "Why didn't this match?" diagnostics (every skipped candidate is
 *     logged in `candidatesEvaluated`)
 *   - Bulk undo (revert a whole run by id, much faster than per-line)
 *
 * No equivalent in Odoo — they reconcile statement-line-by-statement-line
 * inline with no audit log. ERPNext's `Bank Reconciliation Tool` has
 * the workflow but doesn't persist the run.
 */
@Model({
  tableName: 'acc_match_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MatchRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },        // 'MRUN/2026/00012'
    triggeredById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    triggerSource: {
      type: 'enum',
      enumName: 'acc_match_run_trigger_enum',
      enum: ['manual', 'scheduled', 'statement_import', 'event_driven', 'mcp_agent'],
      required: true,
      default: 'manual',
    },

    // ─── Scope ──────────────────────────────────────────────────────
    journalIds: { type: 'jsonb' },                                              // [Journal ids] queried
    statementIds: { type: 'jsonb' },                                            // [BankStatement ids] in scope
    bankStatementLineIds: { type: 'jsonb' },                                    // [BankStatementLine ids] in scope
    dateFrom: { type: 'date' },
    dateTo: { type: 'date' },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_match_run_state_enum',
      enum: ['queued', 'running', 'completed', 'failed', 'reverted'],
      required: true,
      default: 'queued',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },

    // ─── Results ────────────────────────────────────────────────────
    linesEvaluated: { type: 'integer', default: 0 },
    matchesProposed: { type: 'integer', default: 0 },
    matchesAutoApplied: { type: 'integer', default: 0 },
    matchesAwaitingReview: { type: 'integer', default: 0 },
    writeoffAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    matchSetIds: { type: 'jsonb' },                                             // [Reconciliation ids created]
    candidatesEvaluated: { type: 'jsonb' },                                     // [{statementLineId, candidateLineIds, scores, winnerId}, …]
    rulesHit: { type: 'jsonb' },                                                // {ruleId: timesApplied}

    errorMessage: { type: 'text' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['state'] },
    { columns: ['startedAt'] },
    { columns: ['triggerSource'] },
  ]
}
