import { BaseModel, Model } from '@buildlish/core'

/**
 * MatchRule — declarative reconciliation rule evaluated during a match
 * sweep. Composable clauses (amount tolerance + date window + memo
 * regex + vendor tag + dimension expectation) with a scoring weight
 * per clause. When a rule matches with sufficient score, an
 * `AccMatchCandidate` is emitted; if the rule's own confidence is high
 * enough, the copilot auto-applies it.
 *
 * Distinct from the AI skill layer: rules are deterministic, editable
 * by accountants, and generally win over LLM proposals when they fire.
 * The AI copilot uses rule outcomes as strong priors.
 */
@Model({
  tableName: 'acc_match_rules',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Declarative reconciliation rules (amount + memo + date + vendor + dimensions) with auto-apply thresholds.',
    module: 'accounting-inbox',
    nameField: 'name',
    summaryFields: ['code', 'ruleKind', 'appliesToKind', 'autoApplyConfidenceThreshold', 'priority', 'isActive'],
  },
})
export class MatchRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    ruleKind: {
      type: 'enum',
      enumName: 'acc_match_rule_kind_enum',
      enum: [
        'exact_amount_date', 'exact_amount_date_range',
        'amount_within_tolerance', 'amount_and_currency_match',
        'memo_contains_reference', 'memo_regex', 'memo_semantic_similarity',
        'vendor_name_fuzzy', 'vendor_iban_match', 'vendor_reference_match',
        'stripe_payout_pattern', 'sepa_end_to_end_id', 'wire_reference_match',
        'card_last4_and_merchant', 'atm_pattern', 'internal_transfer_pattern',
        'refund_of_prior_charge', 'partial_payment_split',
        'salary_payroll_pattern', 'tax_payment_pattern', 'loan_disbursement_pattern',
        'subscription_recurring_charge', 'dividend_receipt', 'insurance_premium',
        'custom_expression',
      ],
      required: true,
      default: 'amount_within_tolerance',
    },

    /** What kind of source row this rule proposes matches for. */
    appliesToKind: {
      type: 'enum',
      enumName: 'acc_match_rule_applies_to_kind_enum',
      enum: ['inbox_item', 'bank_feed_transaction', 'bank_statement_line', 'invoice', 'bill', 'expense_claim', 'payment'],
      required: true,
      default: 'bank_feed_transaction',
    },
    /** What kind of target row it proposes matching to. */
    targetKind: {
      type: 'enum',
      enumName: 'acc_match_rule_target_kind_enum',
      enum: ['invoice', 'bill', 'expense_claim', 'payment', 'bank_feed_transaction', 'inbox_item', 'journal_entry'],
      required: true,
      default: 'invoice',
    },

    /** Composable clauses. Each with a weight; scoring is weighted average. */
    amountToleranceAbsolute: { type: 'decimal', precision: 18, scale: 4 },
    amountTolerancePct: { type: 'decimal', precision: 5, scale: 2 },
    amountToleranceCurrencyCode: { type: 'string', length: 3 },
    amountClauseWeight: { type: 'decimal', precision: 4, scale: 3, default: 1.0 },

    dateToleranceDaysBefore: { type: 'integer', default: 0 },
    dateToleranceDaysAfter: { type: 'integer', default: 3 },
    dateClauseWeight: { type: 'decimal', precision: 4, scale: 3, default: 0.6 },

    memoRegex: { type: 'string', length: 1000 },
    memoContainsAnyJson: { type: 'jsonb' },
    memoContainsAllJson: { type: 'jsonb' },
    memoExcludeAnyJson: { type: 'jsonb' },
    memoClauseWeight: { type: 'decimal', precision: 4, scale: 3, default: 0.4 },

    vendorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    vendorNameFuzzyMinRatio: { type: 'decimal', precision: 4, scale: 3 },
    vendorIban: { type: 'string', length: 60 },
    vendorReferencePattern: { type: 'string', length: 300 },
    vendorClauseWeight: { type: 'decimal', precision: 4, scale: 3, default: 0.8 },

    /** Optional GL / dimension constraints — narrows candidate pool. */
    expectedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    expectedDimensionsJson: { type: 'jsonb' },
    expectedBookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },

    /** Advanced: a full expression for anything the clauses can't express. */
    conditionExpression: { type: 'string', length: 2000 },

    /** Auto-apply gate. Any rule at or above this confidence produces an auto-applied match. */
    autoApplyConfidenceThreshold: { type: 'decimal', precision: 4, scale: 3, default: 0.95 },
    /** Never auto-apply, always queue a suggestion for a human. */
    alwaysProposeToHuman: { type: 'boolean', default: false },
    /** Amount cap: above this the rule always requires a human. */
    autoApplyMaxAmount: { type: 'decimal', precision: 18, scale: 4 },

    /** Learning integration. */
    seedsAiMemory: { type: 'boolean', default: true, help: 'When accepted, write an ai_memories row so the LLM benefits from the pattern too.' },
    boostedByLearnedPatternIdsJson: { type: 'jsonb' },

    priority: { type: 'integer', default: 100 },
    stopFurtherRules: { type: 'boolean', default: false },
    validFrom: { type: 'datetime' },
    validTo: { type: 'datetime' },
    timesEvaluatedLast30d: { type: 'integer', default: 0 },
    timesMatchedLast30d: { type: 'integer', default: 0 },
    timesAutoAppliedLast30d: { type: 'integer', default: 0 },
    timesHumanConfirmedLast30d: { type: 'integer', default: 0 },
    timesHumanRejectedLast30d: { type: 'integer', default: 0 },
    precisionEstimatePct: { type: 'decimal', precision: 5, scale: 2 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['appliesToKind', 'targetKind', 'isActive', 'priority'] },
    { columns: ['ruleKind', 'isActive'] },
    { columns: ['vendorContactId'] },
    { columns: ['expectedBookId'] },
  ]
}
