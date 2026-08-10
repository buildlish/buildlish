import { BaseModel, Model } from '@buildlish/core'

/**
 * MatchLearnedPattern — thin, fast-lookup index over reconciliation
 * patterns the humans have already confirmed. Each row is the
 * denormalised "when I see X, I mean Y" derived from an accepted
 * `ai_suggestions` verdict + `AccCopilotAppliedAction`. Points at the
 * generic `ai_memories` row so the LLM benefits from the same signal.
 *
 * Distinct from `MatchRule` — those are hand-authored deterministic
 * rules; these are auto-learned from human confirmations. The engine
 * consults both during a sweep and the higher confidence wins.
 */
@Model({
  tableName: 'acc_match_learned_patterns',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Reconciliation patterns learned from confirmed AI suggestions — thin index over ai_memories for the recon domain.',
    module: 'accounting-inbox',
    nameField: 'signature',
    summaryFields: ['patternKind', 'signature', 'suggestedAction', 'confirmationsCount', 'confidence', 'isActive'],
  },
})
export class MatchLearnedPattern extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    patternKind: {
      type: 'enum',
      enumName: 'acc_match_learned_pattern_kind_enum',
      enum: [
        'memo_to_account',
        'memo_to_dimensions',
        'merchant_to_account',
        'merchant_to_dimensions',
        'iban_to_vendor',
        'amount_pattern_to_recurring_bill',
        'reference_to_invoice',
        'card_last4_to_expense_category',
        'internal_transfer_pair',
        'refund_to_original_charge',
        'salary_to_payroll_run',
        'tax_authority_pattern',
        'stripe_payout_split_pattern',
        'sepa_direct_debit_mandate',
        'other',
      ],
      required: true,
    },
    signature: { type: 'string', required: true, length: 500, help: 'Canonicalised signature used for O(1) lookup during a sweep — e.g. normalised memo tokens, IBAN, merchant slug + amount bucket.' },
    signatureHash: { type: 'string', length: 128, help: 'Hash of the signature for cheap indexing.' },

    /** What the human confirmed the pattern means. */
    suggestedAction: {
      type: 'enum',
      enumName: 'acc_match_learned_pattern_action_enum',
      enum: ['auto_code_to_account', 'auto_match_to_recurring_bill', 'auto_link_to_vendor', 'auto_split_by_ratio', 'auto_ignore', 'auto_flag_for_review', 'other'],
      required: true,
      default: 'auto_code_to_account',
    },
    suggestedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    suggestedDimensionsJson: { type: 'jsonb' },
    suggestedVendorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    suggestedMemoTemplate: { type: 'string', length: 500 },
    suggestedTaxCodeId: { type: 'uuid', reference: { table: 'acc_tax_codes', field: 'id', onDelete: 'SET NULL' } },
    suggestedSplitRatioJson: { type: 'jsonb' },
    suggestedBookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },

    /** Scope — narrow to a specific tenant/company/book/currency. Omit to make it global for the tenant. */
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    bookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'CASCADE' } },
    currencyCode: { type: 'string', length: 3 },
    countryCode: { type: 'string', length: 2 },

    /** Learning statistics. */
    firstConfirmedAt: { type: 'datetime' },
    lastConfirmedAt: { type: 'datetime' },
    confirmationsCount: { type: 'integer', default: 1 },
    contradictionsCount: { type: 'integer', default: 0, help: 'How many times a human rejected an auto-apply of this pattern — decays confidence.' },
    consecutiveConfirmationsSinceLastContradiction: { type: 'integer', default: 0 },
    lastAppliedAt: { type: 'datetime' },
    timesAppliedTotal: { type: 'integer', default: 0 },
    confidence: { type: 'decimal', precision: 4, scale: 3, default: 0.5, help: '0..1 rolling confidence derived from confirmations/contradictions.' },

    /** Provenance — the seed and running memory. */
    seedSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    seedAppliedActionId: { type: 'uuid', reference: { table: 'acc_copilot_applied_actions', field: 'id', onDelete: 'SET NULL' } },
    aiMemoryId: { type: 'uuid', reference: { table: 'ai_memories', field: 'id', onDelete: 'SET NULL' } },

    /** Optional TTL for time-limited patterns (e.g. this quarter's promotional charge). */
    expiresAt: { type: 'datetime' },
    isActive: { type: 'boolean', default: true },
    isSystemDerived: { type: 'boolean', default: true, help: 'True = auto-learned; false = human explicitly added.' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['signatureHash'] },
    { columns: ['patternKind', 'isActive'] },
    { columns: ['companyId', 'bookId', 'isActive'] },
    { columns: ['suggestedAccountId'] },
    { columns: ['suggestedVendorContactId'] },
    { columns: ['aiMemoryId'] },
    { columns: ['confidence'] },
    { columns: ['expiresAt'] },
  ]
}
