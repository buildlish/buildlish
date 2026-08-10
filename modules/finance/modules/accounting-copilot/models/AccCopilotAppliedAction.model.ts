import { BaseModel, Model } from '@buildlish/core'

/**
 * AccCopilotAppliedAction — the audit trail from `ai_suggestions.id`
 * to the concrete accounting record the apply-handler created (or
 * updated) when the suggestion was accepted (by a human or by
 * auto-apply). Distinct from the generic verdict on `ai_suggestions`,
 * which only records the human's YES/NO/EDIT — this row records what
 * *happened* to the ledger as a result.
 *
 * Immutable-ish: one row per apply. If a user later reverses the
 * outcome (e.g. voids the JE), a fresh row with `reverseOfAppliedId`
 * points back so the timeline stays intact.
 */
@Model({
  tableName: 'acc_copilot_applied_actions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Audit trail from an ai_suggestions.id to the concrete accounting record it produced on approval.',
    module: 'accounting-copilot',
    nameField: 'code',
    summaryFields: ['code', 'actionCode', 'suggestionId', 'appliedRecordTable', 'appliedRecordId', 'appliedBy'],
  },
})
export class AccCopilotAppliedAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },

    /** Provenance — always fill both if known. */
    suggestionId: { type: 'uuid', required: true, reference: { table: 'ai_suggestions', field: 'id', onDelete: 'RESTRICT' } },
    runId: { type: 'uuid', reference: { table: 'ai_runs', field: 'id', onDelete: 'SET NULL' } },
    actionCode: { type: 'string', required: true, length: 100 },
    actionKind: { type: 'string', length: 100 },
    domainArea: { type: 'string', length: 100 },
    skillCode: { type: 'string', length: 100 },
    agentCode: { type: 'string', length: 100 },

    /** How this got applied. */
    appliedVia: {
      type: 'enum',
      enumName: 'acc_copilot_applied_action_via_enum',
      enum: [
        'human_accepted_as_is', 'human_accepted_with_edits',
        'auto_applied_high_confidence', 'auto_applied_shadow_mode',
        'auto_applied_dry_run', 'batch_apply_bulk',
        'replayed_from_learned_rule', 'system_reversal', 'admin_override',
      ],
      required: true,
      default: 'human_accepted_as_is',
    },
    appliedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    appliedAt: { type: 'datetime', required: true, default: 'NOW()' },

    /** Snapshot of the payload actually applied (post-edit). */
    appliedPayloadJson: { type: 'jsonb', required: true },
    /** Delta if the human edited before accepting — cheap way to slice learning signal. */
    editDeltaJson: { type: 'jsonb' },

    /** The concrete record that changed on the ledger. */
    appliedRecordTable: { type: 'string', required: true, length: 100, help: 'e.g. acc_journal_entries, acc_invoices, acc_bank_feed_transactions.' },
    appliedRecordId: { type: 'uuid', required: true },
    appliedRecordCode: { type: 'string', length: 100 },

    /** Common shortcuts to the most-frequent side effects, for fast joining without polymorphic queries. */
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    billId: { type: 'uuid', reference: { table: 'acc_bills', field: 'id', onDelete: 'SET NULL' } },
    bankFeedTransactionId: { type: 'uuid', reference: { table: 'acc_bank_feed_transactions', field: 'id', onDelete: 'SET NULL' } },
    inboxMatchCandidateId: { type: 'uuid', reference: { table: 'acc_match_candidates', field: 'id', onDelete: 'SET NULL' } },
    receiptId: { type: 'uuid', reference: { table: 'acc_receipts', field: 'id', onDelete: 'SET NULL' } },
    reconciliationBatchId: { type: 'uuid' },

    /** Monetary summary — helps analytics roll up "how much did the AI process in Q3". */
    amountApplied: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    bookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },
    accountingPeriodId: { type: 'uuid', reference: { table: 'acc_periods', field: 'id', onDelete: 'SET NULL' } },

    /** Reversal / rework. If a later admin voids the JE this apply produced, we don't delete this row — we log a fresh reversal row. */
    isReversed: { type: 'boolean', default: false },
    reversedAt: { type: 'datetime' },
    reversedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reversalReason: { type: 'string', length: 500 },
    reverseOfAppliedId: { type: 'uuid', reference: { table: 'acc_copilot_applied_actions', field: 'id', onDelete: 'SET NULL' } },

    /** If auto-applied and later the human corrected it, this feeds the learning signal. */
    postApplyHumanCorrectionSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },

    /** The AI memory row the acceptance produced — mirrors `ai_suggestions.learnedMemoryId` for fast joins. */
    learnedMemoryId: { type: 'uuid', reference: { table: 'ai_memories', field: 'id', onDelete: 'SET NULL' } },

    confidenceAtApply: { type: 'decimal', precision: 4, scale: 3 },
    autoApplyPolicyId: { type: 'uuid', reference: { table: 'acc_copilot_auto_apply_policies', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['suggestionId'] },
    { columns: ['actionCode', 'appliedAt'] },
    { columns: ['appliedRecordTable', 'appliedRecordId'] },
    { columns: ['journalEntryId'] },
    { columns: ['invoiceId'] },
    { columns: ['billId'] },
    { columns: ['bankFeedTransactionId'] },
    { columns: ['inboxMatchCandidateId'] },
    { columns: ['receiptId'] },
    { columns: ['appliedByUserId', 'appliedAt'] },
    { columns: ['bookId', 'accountingPeriodId'] },
    { columns: ['learnedMemoryId'] },
    { columns: ['isReversed'] },
  ]
}
