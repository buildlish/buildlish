import { BaseModel, Model } from '@buildlish/core'

/**
 * MatchCandidate — a scored, explainable proposal that this InboxItem
 * (or BankStatementLine) corresponds to a specific BankStatementLine,
 * Invoice, Bill, or Payment.
 *
 * Each per-field score (`amountScore`, `dateScore`, `nameScore`,
 * `currencyScore`, `referenceScore`) is preserved so the UI can show
 * *why* the AI suggested this match — and so we can debug a bad
 * suggestion later.
 *
 * Better than Midday's `transactionMatchSuggestions`:
 *   - Polymorphic — works for inbox→bankline, inbox→invoice, bankline→
 *     invoice, bankline→payment, in one table.
 *   - First-class `decision` enum (`auto_applied`, `accepted_by_user`,
 *     `rejected_by_user`, `superseded`) so the feedback loop has a
 *     clean signal to retrain on.
 *   - `ruleSource` discriminates `ai_llm`/`embedding_similarity`/
 *     `deterministic_rule`/`fuzzy_string`/`exact_amount_date` so model
 *     performance is breakable down by technique.
 *   - Belongs to `matchRunId` so a single sweep's outcomes are grouped
 *     (consistent with our MatchRule/MatchRun vocabulary).
 */
@Model({
  tableName: 'acc_match_candidates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MatchCandidate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    matchRunId: { type: 'uuid', reference: { table: 'acc_match_runs', field: 'id', onDelete: 'SET NULL' } },
    ruleId: { type: 'uuid', reference: { table: 'acc_match_rules', field: 'id', onDelete: 'SET NULL' } },

    // ─── Source (the row needing a match) ──────────────────────────
    sourceKind: {
      type: 'enum',
      enumName: 'acc_match_source_kind_enum',
      enum: ['inbox_item', 'bank_statement_line', 'invoice', 'payment'],
      required: true,
    },
    sourceId: { type: 'uuid', required: true },
    inboxItemId: { type: 'uuid', reference: { table: 'acc_inbox_items', field: 'id', onDelete: 'CASCADE' } },
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'CASCADE' } },

    // ─── Target (the row being proposed as the match) ──────────────
    targetKind: {
      type: 'enum',
      enumName: 'acc_match_target_kind_enum',
      enum: ['bank_statement_line', 'invoice', 'bill', 'payment', 'journal_line', 'open_balance'],
      required: true,
    },
    targetId: { type: 'uuid', required: true },
    targetInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'CASCADE' } },
    targetPaymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'CASCADE' } },

    // ─── Why this rank (explainable) ───────────────────────────────
    ruleSource: {
      type: 'enum',
      enumName: 'acc_match_rule_source_enum',
      enum: ['ai_llm', 'embedding_similarity', 'deterministic_rule', 'fuzzy_string', 'exact_amount_date', 'partner_history', 'reference_match', 'mcp_agent'],
      required: true,
    },
    aiModelId: { type: 'string', length: 100 },

    amountScore: { type: 'decimal', precision: 5, scale: 4 },                   // 0..1
    currencyScore: { type: 'decimal', precision: 5, scale: 4 },
    dateScore: { type: 'decimal', precision: 5, scale: 4 },
    nameScore: { type: 'decimal', precision: 5, scale: 4 },                     // vendor / partner
    referenceScore: { type: 'decimal', precision: 5, scale: 4 },
    bankDetailsScore: { type: 'decimal', precision: 5, scale: 4 },              // IBAN / account match
    historyScore: { type: 'decimal', precision: 5, scale: 4 },                  // partner pattern
    confidenceScore: { type: 'decimal', precision: 5, scale: 4, required: true },

    explanation: { type: 'jsonb' },                                             // {factors:[{field,value,weight}], rationale:"..."}

    // ─── Outcome ───────────────────────────────────────────────────
    decision: {
      type: 'enum',
      enumName: 'acc_match_candidate_decision_enum',
      enum: ['pending', 'auto_applied', 'accepted_by_user', 'rejected_by_user', 'superseded', 'expired'],
      required: true,
      default: 'pending',
    },
    decidedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    decidedAt: { type: 'datetime' },
    decisionReason: { type: 'string', length: 300 },

    // When accepted, the resulting MatchSet (the Reconciliation record)
    matchSetId: { type: 'uuid', reference: { table: 'acc_reconciliations', field: 'id', onDelete: 'SET NULL' } },

    expiresAt: { type: 'datetime' },                                            // candidates stale after N days
  }

  static indexes = [
    { columns: ['sourceKind', 'sourceId', 'decision'] },
    { columns: ['targetKind', 'targetId'] },
    { columns: ['matchRunId'] },
    { columns: ['inboxItemId'] },
    { columns: ['bankStatementLineId'] },
    { columns: ['confidenceScore'] },
    { columns: ['decision', 'expiresAt'] },
  ]
}
