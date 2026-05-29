import { BaseModel, Model } from '@buildlish/core'

/**
 * MatchRule — declarative rule that auto-matches bank statement lines
 * against existing journal lines (open invoices, payments, prepayments)
 * or auto-creates the counterpart entry (bank fees, FX gain/loss).
 *
 * Better than Odoo's `account.reconcile.model`:
 *   - One rule covers BOTH "match-existing" and "auto-write-off" modes
 *     via `outcome`, instead of two model types.
 *   - First-class predicate DSL in `matchPredicate` (jsonb) — readable
 *     in the form view, no Python eval.
 *   - Confidence-based dispatch: rules emit a score 0-1, MatchRun picks
 *     the highest; ties surface in the reconcile UI for human review.
 *   - AI scoring slot (`aiModelId`, `aiThreshold`) — when LLM-suggested
 *     a match, the model id is stamped on the resulting MatchSet for
 *     audit and feedback-loop training.
 */
@Model({
  tableName: 'acc_match_rules',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MatchRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    ruleType: {
      type: 'enum',
      enumName: 'acc_match_rule_type_enum',
      enum: ['match_open_items', 'auto_writeoff', 'bank_fee', 'fx_gain_loss', 'cash_discount', 'rounding', 'ai_suggested'],
      required: true,
    },

    // ─── Scope ──────────────────────────────────────────────────────
    journalIds: { type: 'jsonb' },                                              // [Journal ids] — null = any
    accountIds: { type: 'jsonb' },                                              // [Account ids] — null = any
    partnerScope: {
      type: 'enum',
      enumName: 'acc_match_rule_partner_scope_enum',
      enum: ['any', 'customers', 'vendors', 'employees', 'specific'],
      default: 'any',
    },
    partnerIds: { type: 'jsonb' },                                              // when partnerScope='specific'

    // ─── Predicate (declarative match conditions) ───────────────────
    matchPredicate: { type: 'jsonb' },
    /**
     * Example shape:
     * {
     *   amount: { mode: 'exact' | 'tolerance', tolerancePct: 0.5, toleranceAbs: 0.10 },
     *   dateWindow: { daysBefore: 7, daysAfter: 30 },
     *   reference: { mode: 'contains' | 'regex' | 'fuzzy', value: '...', minScore: 0.85 },
     *   partnerMatch: { mode: 'exact' | 'fuzzy_name' | 'bank_account', minScore: 0.8 },
     *   currency: 'same' | 'any'
     * }
     */

    // ─── Outcome (what to do when matched) ──────────────────────────
    outcome: {
      type: 'enum',
      enumName: 'acc_match_rule_outcome_enum',
      enum: ['reconcile_only', 'create_writeoff', 'create_counterpart', 'route_for_review'],
      required: true,
      default: 'reconcile_only',
    },
    writeoffAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    writeoffTaxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },
    writeoffMaxAmount: { type: 'decimal', precision: 24, scale: 6 },
    writeoffLabel: { type: 'string', length: 200 },

    // ─── AI hooks ───────────────────────────────────────────────────
    aiModelId: { type: 'string', length: 100 },                                 // e.g. 'gpt-4o-mini' or local model name
    aiThreshold: { type: 'decimal', precision: 5, scale: 2, default: '0.80' },  // 0-1
    aiTrainingDataset: { type: 'string', length: 200 },                          // tag for feedback collection

    // ─── Confidence / priority ──────────────────────────────────────
    baseConfidence: { type: 'decimal', precision: 5, scale: 2, default: '1.00' },
    priority: { type: 'integer', default: 100 },                                // lower runs first
    autoApply: { type: 'boolean', default: false },                             // if true, no human review needed
    minConfidenceToAutoApply: { type: 'decimal', precision: 5, scale: 2, default: '0.95' },

    active: { type: 'boolean', default: true, required: true },

    // Telemetry
    timesApplied: { type: 'integer', default: 0 },
    timesReverted: { type: 'integer', default: 0 },                             // human undid the match — feeds the learner
    lastAppliedAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['ruleType'] },
    { columns: ['active', 'priority'] },
  ]
}
