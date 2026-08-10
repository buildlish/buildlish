import { BaseModel, Model } from '@buildlish/core'

/**
 * AccCopilotAction — the accounting-domain vocabulary of what the AI
 * can propose. Each row defines: which proposal-kind (matches the
 * `kind` enum on `ai_suggestions`), the JSON-Schema of the payload,
 * which `ai_skills` code produces it, the apply-handler that runs on
 * human approval (or auto-approval), the default confidence threshold
 * to auto-apply, and the downstream table the applied side-effect
 * lands in.
 *
 * This table is the *only* thing accounting-copilot needs to add on
 * top of the standard `ai` module. Everything else (proposals,
 * verdicts, learning, memory, budgets, tool grants) is generic and
 * lives on the ai_* tables.
 */
@Model({
  tableName: 'acc_copilot_actions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Accounting-domain vocabulary of AI proposal kinds — bridges ai_suggestions to concrete accounting side effects.',
    module: 'accounting-copilot',
    nameField: 'name',
    summaryFields: ['code', 'actionKind', 'produceBySkillCode', 'defaultAutoApplyThreshold', 'isActive'],
  },
})
export class AccCopilotAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 100, unique: true, help: 'Stable machine code, e.g. "code_expense_line", "match_bank_tx".' },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    /**
     * The domain operation the AI is proposing. Extends (does not
     * replace) the generic `ai_suggestions.kind` enum with accounting
     * specifics. On the suggestion row we still write the generic kind
     * ("suggest_action", "set_fields", etc.) plus this action code in
     * the proposal payload so downstream analytics can slice both ways.
     */
    actionKind: {
      type: 'enum',
      enumName: 'acc_copilot_action_kind_enum',
      enum: [
        'code_expense_line', 'code_bill_line', 'code_bank_transaction',
        'match_bank_transaction', 'match_invoice_payment', 'match_bill_payment',
        'propose_journal_entry', 'propose_reversing_entry', 'propose_accrual',
        'propose_provision_addition', 'propose_provision_release', 'propose_provision_unwind',
        'propose_fx_revaluation', 'propose_depreciation_run', 'propose_lease_posting',
        'propose_revenue_recognition', 'propose_deferred_revenue_release',
        'propose_reclassification', 'propose_correcting_entry',
        'propose_close_task', 'propose_close_task_completion',
        'propose_dimension_tags', 'propose_cost_center', 'propose_project_tag',
        'propose_tax_code', 'propose_withholding_tax', 'propose_tax_return_line',
        'extract_receipt_lines', 'extract_bank_statement', 'extract_bill_lines',
        'flag_anomaly', 'flag_duplicate_payment', 'flag_missing_receipt', 'flag_policy_violation',
        'suggest_payment_terms', 'suggest_credit_hold', 'suggest_write_off',
        'narrate_variance', 'narrate_cashflow_signal', 'suggest_forecast_adjustment',
        'suggest_budget_reallocation', 'suggest_pricing_review',
        'other',
      ],
      required: true,
    },
    domainArea: {
      type: 'enum',
      enumName: 'acc_copilot_action_domain_area_enum',
      enum: [
        'ap_bills', 'ar_invoices', 'banking', 'reconciliation', 'expenses', 'receipts',
        'general_ledger', 'close', 'revenue', 'provisions', 'assets', 'lease',
        'fx', 'tax', 'debt', 'cashflow', 'budgets', 'consolidation', 'analytics',
      ],
      required: true,
      default: 'general_ledger',
    },

    /** The AI skill (in `ai_skills`) that produces this proposal. */
    produceBySkillCode: { type: 'string', length: 100 },
    /** Optional agent (in `ai_agents`) that orchestrates skill selection. */
    orchestratingAgentCode: { type: 'string', length: 100 },
    /** JSON Schema of the proposal payload; validated when suggestion is created. */
    proposalPayloadSchemaJson: { type: 'jsonb' },
    /** JSON Schema of the fields the human is allowed to edit before accepting. */
    editableFieldsSchemaJson: { type: 'jsonb' },

    /**
     * Applying a suggestion is a side effect. This code identifies the
     * handler function (registered in the module's action-registry)
     * that runs on approval — e.g. `apply.code_bank_transaction.v1`.
     * Keeps proposal → JE decoupled from the AI layer.
     */
    applyHandlerCode: { type: 'string', required: true, length: 200 },
    /** Concrete table the applied action creates a row in (or updates). */
    appliesToTable: { type: 'string', length: 100 },
    /** Whether apply produces a reversible operation (JE with reverse pointer, etc.). */
    isReversible: { type: 'boolean', default: true },

    /**
     * Below this confidence, always queue for a human; above, may
     * auto-apply IF the AutoApplyPolicy also permits it for this
     * book / dimension / amount / user.
     */
    defaultAutoApplyThreshold: { type: 'decimal', precision: 4, scale: 3, default: 0.95, help: '0..1; suggestions at or above this may be considered for auto-apply (still gated by AutoApplyPolicy).' },
    /** Never auto-apply, regardless of confidence — force human. */
    alwaysRequireHuman: { type: 'boolean', default: false },
    /** Auto-apply hard cap. If proposed amount exceeds this, force human even at 0.99 confidence. */
    autoApplyMaxAmount: { type: 'decimal', precision: 18, scale: 4 },
    autoApplyMaxAmountCurrencyCode: { type: 'string', length: 3 },

    /** TTL for suggestions of this kind — inherits to `ai_suggestions.expiresAt`. */
    defaultSuggestionTtlDays: { type: 'integer', default: 30 },

    /**
     * Required signals collected before proposing (helps the AI):
     * "vendor_history", "prior_periods", "budget_line", "invoice_pdf".
     */
    requiredContextSignalsJson: { type: 'jsonb' },

    /** UI hints for the review queue: preferred renderer, comparison base, colour, icon. */
    reviewUiHintsJson: { type: 'jsonb' },
    iconName: { type: 'string', length: 80 },
    color: { type: 'color' },

    /** Where in the accounting menu tree the queue for this action shows up. */
    menuGroup: { type: 'string', length: 100 },

    /** Lightweight analytics — refreshed by a nightly job. */
    lastRunAt: { type: 'datetime' },
    totalProposedLast30d: { type: 'integer', default: 0 },
    autoAppliedLast30d: { type: 'integer', default: 0 },
    humanAcceptedLast30d: { type: 'integer', default: 0 },
    humanModifiedLast30d: { type: 'integer', default: 0 },
    humanRejectedLast30d: { type: 'integer', default: 0 },
    acceptanceRatePctLast30d: { type: 'decimal', precision: 5, scale: 2 },

    sequence: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['actionKind', 'isActive'] },
    { columns: ['domainArea', 'isActive'] },
    { columns: ['produceBySkillCode'] },
    { columns: ['orchestratingAgentCode'] },
  ]
}
