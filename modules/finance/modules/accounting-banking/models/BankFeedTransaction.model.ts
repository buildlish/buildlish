import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * BankFeedTransaction — one raw statement line as delivered by the
 * aggregator. Immutable landing zone: nothing here is a JE yet. The AI
 * copilot picks these up and emits `ai_suggestions` proposing (a)
 * coding (account + dimensions + memo + tax code) and/or (b) a
 * reconciliation match to an existing invoice/bill/expense/payment.
 * The suggestion → verdict → applied-action flow moves it to a real
 * JE in the ledger.
 *
 * Held separately from `acc_journal_entries` so re-syncs, corrections,
 * and duplicate detection are safe.
 */
@Model({
  tableName: 'acc_bank_feed_transactions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Raw imported bank statement lines awaiting coding + reconciliation. AI copilot proposes coding and matches via ai_suggestions.',
    module: 'accounting-banking',
    nameField: 'description',
    summaryFields: ['postedAt', 'amount', 'currencyCode', 'description', 'merchantName', 'state', 'confidenceScore'],
  },
})
export class BankFeedTransaction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },

    /** Ownership. */
    connectionId: { type: 'uuid', required: true, reference: { table: 'acc_bank_connections', field: 'id', onDelete: 'CASCADE' } },
    institutionId: { type: 'uuid', reference: { table: 'acc_bank_institutions', field: 'id', onDelete: 'SET NULL' } },
    providerVendorCode: { type: 'string', length: 100 },
    providerAccountId: { type: 'string', length: 200, help: 'Aggregator\'s account identifier (Plaid account_id, Lean account_id, …).' },
    providerTransactionId: { type: 'string', length: 200, help: 'Aggregator\'s canonical transaction id for idempotency.' },
    providerPendingTransactionId: { type: 'string', length: 200, help: 'When pending, aggregator often issues a separate id.' },

    /** The transaction facts. */
    postedAt: { type: 'datetime', required: true },
    authorizedAt: { type: 'datetime' },
    valueDate: { type: 'date' },
    amount: { type: 'decimal', required: true, precision: 18, scale: 4, help: 'Signed: debit negative, credit positive (or vice versa per bank convention — normalised on import).' },
    signedDirection: {
      type: 'enum',
      enumName: 'acc_bank_feed_transaction_signed_direction_enum',
      enum: ['inflow', 'outflow', 'transfer_in', 'transfer_out', 'fee', 'interest_received', 'interest_paid', 'unknown'],
      required: true,
      default: 'unknown',
    },
    currencyCode: { type: 'string', length: 3, required: true },
    fxRateToBookCurrency: { type: 'decimal', precision: 18, scale: 8 },
    bookAmount: { type: 'decimal', precision: 18, scale: 4 },
    bookCurrencyCode: { type: 'string', length: 3 },
    runningBalance: { type: 'decimal', precision: 18, scale: 4 },

    /** Descriptors as delivered by the bank (verbatim) + normalized. */
    description: { type: 'string', length: 1000 },
    rawMemo: { type: 'text' },
    normalizedMemo: { type: 'string', length: 500 },
    merchantName: { type: 'string', length: 300 },
    merchantMcc: { type: 'string', length: 10 },
    merchantWebsite: { type: 'string', length: 500 },
    merchantLogoUrl: { type: 'string', length: 1000 },
    merchantContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    counterpartyIban: { type: 'string', length: 60 },
    counterpartyAccountNumber: { type: 'string', length: 60 },
    counterpartyBankName: { type: 'string', length: 200 },
    counterpartyNameRaw: { type: 'string', length: 300 },
    referenceNumber: { type: 'string', length: 200 },
    endToEndId: { type: 'string', length: 200 },
    mandateReference: { type: 'string', length: 200 },
    paymentMethod: {
      type: 'enum',
      enumName: 'acc_bank_feed_transaction_payment_method_enum',
      enum: ['ach', 'wire', 'sepa_credit', 'sepa_debit', 'card', 'atm', 'cheque', 'cash', 'internal_transfer', 'standing_order', 'direct_debit', 'digital_wallet', 'crypto', 'other'],
    },
    cardLast4: { type: 'string', length: 4 },
    cardBrand: { type: 'string', length: 30 },

    /** Aggregator's own category (Plaid / SaltEdge / Lean). Kept for reference; not authoritative. */
    providerCategoryPathJson: { type: 'jsonb' },
    providerConfidence: { type: 'decimal', precision: 4, scale: 3 },

    /** Location for card-present transactions. */
    locationCity: { type: 'string', length: 120 },
    locationCountry: { type: 'string', length: 2 },
    locationLatitude: { type: 'decimal', precision: 10, scale: 7 },
    locationLongitude: { type: 'decimal', precision: 10, scale: 7 },
    locationMerchantAddress: { type: 'string', length: 500 },

    /** Lifecycle & pipeline state — this drives the copilot inbox. */
    state: {
      type: 'enum',
      enumName: 'acc_bank_feed_transaction_state_enum',
      enum: [
        'pending_at_bank',
        'posted_unprocessed',
        'awaiting_ai_coding',
        'ai_coding_proposed',
        'ai_match_proposed',
        'awaiting_human_review',
        'auto_applied',
        'human_approved',
        'human_edited',
        'human_rejected',
        'matched_to_ledger',
        'coded_no_match',
        'excluded_by_rule',
        'ignored_by_user',
        'reversed_by_bank',
        'duplicate_of_prior',
        'archived',
      ],
      required: true,
      default: 'posted_unprocessed',
    },

    /** Latest proposal + confidence — denormalised for fast queue rendering. */
    latestSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    proposedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    proposedDimensionsJson: { type: 'jsonb' },
    proposedMemo: { type: 'string', length: 500 },
    proposedMatchRecordTable: { type: 'string', length: 100 },
    proposedMatchRecordId: { type: 'uuid' },
    confidenceScore: { type: 'decimal', precision: 4, scale: 3 },
    autoAppliedFlag: { type: 'boolean', default: false },
    isDuplicateSuspect: { type: 'boolean', default: false },
    duplicateOfTransactionId: { type: 'uuid', reference: { table: 'acc_bank_feed_transactions', field: 'id', onDelete: 'SET NULL' } },

    /** Result — after the suggestion is applied. */
    resolvedJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    resolvedMatchCandidateId: { type: 'uuid', reference: { table: 'acc_match_candidates', field: 'id', onDelete: 'SET NULL' } },
    resolvedAppliedActionId: { type: 'uuid', reference: { table: 'acc_copilot_applied_actions', field: 'id', onDelete: 'SET NULL' } },
    resolvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    resolvedAt: { type: 'datetime' },
    resolvedNotes: { type: 'text' },

    /** Book / period the entry landed in (denormalised for reporting). */
    bookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },
    accountingPeriodId: { type: 'uuid', reference: { table: 'acc_periods', field: 'id', onDelete: 'SET NULL' } },

    /** Provenance. */
    syncRunId: { type: 'uuid', reference: { table: 'acc_bank_sync_runs', field: 'id', onDelete: 'SET NULL' } },
    importedAt: { type: 'datetime', required: true, default: 'NOW()' },
    lastRefreshedAt: { type: 'datetime' },
    rawProviderPayloadJson: { type: 'jsonb' },

    tags: { type: 'tags' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['connectionId', 'postedAt'] },
    { columns: ['providerVendorCode', 'providerTransactionId'], unique: true },
    { columns: ['state', 'confidenceScore'] },
    { columns: ['state', 'postedAt'] },
    { columns: ['merchantContactId'] },
    { columns: ['normalizedMemo'] },
    { columns: ['latestSuggestionId'] },
    { columns: ['resolvedJournalEntryId'] },
    { columns: ['duplicateOfTransactionId'] },
    { columns: ['bookId', 'accountingPeriodId'] },
  ]

  static async actionApproveProposal(ids: string[]) {
    for (const id of ids) eventBus.emit('accounting-banking:approve_proposal', { id })
    return { effect: 'reload' as const, message: `${ids.length} proposal(s) approved`, type: 'success' as const }
  }

  static async actionRejectProposal(ids: string[], reason?: string) {
    for (const id of ids) eventBus.emit('accounting-banking:reject_proposal', { id, reason })
    return { effect: 'reload' as const, message: `${ids.length} proposal(s) rejected`, type: 'warning' as const }
  }

  static async actionMarkDuplicate(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'duplicate_of_prior', isDuplicateSuspect: true })
      eventBus.emit('accounting-banking:mark_duplicate', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} marked duplicate`, type: 'warning' as const }
  }
}
