import { BaseModel, Model } from '@buildlish/core'

/**
 * BankStatementLine — one transaction on a bank statement.
 *
 *   - When sourced from a manual import (CSV/OFX/MT940) `connectionId`
 *     is null. When fed live by accounting-banking, both `connectionId`
 *     and `providerTxnId` are set so we can dedupe across syncs.
 *   - Inbox: `inboxItemId` links to the receipt/bill that pairs with
 *     this line, written once a MatchCandidate is accepted.
 *   - Enrichment fields (`merchantName`, `categorySuggestionId`,
 *     `enrichmentCompleted`) capture AI / rule output without polluting
 *     the original bank data — `rawDescription` keeps the byte-perfect
 *     payload from the provider for audit.
 */
@Model({
  tableName: 'acc_bank_statement_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BankStatementLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    statementId: { type: 'uuid', required: true, reference: { table: 'acc_bank_statements', field: 'id', onDelete: 'CASCADE' } },

    // ─── Source provenance ─────────────────────────────────────────
    connectionId: { type: 'uuid', reference: { table: 'acc_bank_connections', field: 'id', onDelete: 'SET NULL' } },
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },
    providerTxnId: { type: 'string', length: 200 },                              // dedup key — provider-issued
    providerCategoryHint: { type: 'string', length: 200 },                       // e.g. Plaid category hint

    txnDate: { type: 'date', required: true },
    valueDate: { type: 'date' },
    postedDate: { type: 'date' },                                                // when bank cleared the txn
    description: { type: 'string', length: 500 },
    rawDescription: { type: 'string', length: 1000 },                            // byte-perfect provider string
    counterpartyName: { type: 'string', length: 200 },
    counterpartyAccount: { type: 'string', length: 100 },
    merchantName: { type: 'string', length: 200 },                               // cleaned vendor (e.g. "AWS")
    merchantLogoUrl: { type: 'string', length: 500 },
    reference: { type: 'string', length: 200 },

    // ─── Money (native + company) ──────────────────────────────────
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },        // +receipt, -payment
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },
    amountCompany: { type: 'decimal', precision: 24, scale: 6 },
    companyCurrencyCode: { type: 'string', length: 3 },

    // ─── Tax (extracted per-row) ───────────────────────────────────
    taxAmount: { type: 'decimal', precision: 24, scale: 6 },
    taxRate: { type: 'decimal', precision: 9, scale: 4 },
    taxType: { type: 'string', length: 60 },                                     // 'vat', 'gst', 'withholding'
    taxReportingCode: { type: 'string', length: 60 },                            // links to government form box

    // ─── Granular status (Midday-inspired UX) ──────────────────────
    txnStatus: {
      type: 'enum',
      enumName: 'acc_bank_statement_line_txn_status_enum',
      enum: ['posted', 'pending', 'cancelled', 'excluded', 'duplicate', 'returned'],
      default: 'posted',
      required: true,
    },
    state: {
      type: 'enum',
      enumName: 'acc_statement_line_state_enum',
      enum: ['pending', 'analyzing', 'suggested_match', 'no_match', 'matched', 'partially_matched', 'manual', 'ignored', 'archived'],
      default: 'pending',
      required: true,
    },

    // ─── Recurring detection ───────────────────────────────────────
    recurring: { type: 'boolean', default: false },
    recurringFrequency: {
      type: 'enum',
      enumName: 'acc_bank_statement_line_recurring_freq_enum',
      enum: ['unknown', 'weekly', 'biweekly', 'monthly', 'semi_monthly', 'quarterly', 'annually', 'irregular'],
      default: 'unknown',
    },
    recurringGroupId: { type: 'uuid' },                                          // groups detected siblings

    // ─── Categorisation + enrichment ───────────────────────────────
    categoryId: { type: 'uuid', reference: { table: 'acc_account_types', field: 'id', onDelete: 'SET NULL' } },
    accountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    enrichmentCompleted: { type: 'boolean', default: false },
    enrichmentSource: {
      type: 'enum',
      enumName: 'acc_bank_statement_line_enrichment_source_enum',
      enum: ['none', 'ai_llm', 'embedding', 'rule', 'user', 'provider'],
      default: 'none',
    },

    // ─── Reconciliation ────────────────────────────────────────────
    matchedEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    matchedPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    matchSetId: { type: 'uuid', reference: { table: 'acc_reconciliations', field: 'id', onDelete: 'SET NULL' } },
    inboxItemId: { type: 'uuid', reference: { table: 'acc_inbox_items', field: 'id', onDelete: 'SET NULL' } },

    // ─── AI suggestions (pre-decision) ─────────────────────────────
    aiSuggestedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedCategoryId: { type: 'uuid', reference: { table: 'acc_account_types', field: 'id', onDelete: 'SET NULL' } },
    aiConfidence: { type: 'decimal', precision: 5, scale: 4 },
    aiNotes: { type: 'text' },

    // ─── Geo / channel (Plaid-ish enrichment) ──────────────────────
    locationCity: { type: 'string', length: 100 },
    locationCountry: { type: 'string', length: 2 },
    paymentChannel: {
      type: 'enum',
      enumName: 'acc_bank_statement_line_channel_enum',
      enum: ['unknown', 'online', 'in_store', 'atm', 'wire', 'ach', 'check', 'card', 'fees'],
      default: 'unknown',
    },

    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['statementId', 'txnDate'] },
    { columns: ['connectionId', 'providerTxnId'] },
    { columns: ['bankAccountId', 'txnDate'] },
    { columns: ['state'] },
    { columns: ['txnStatus'] },
    { columns: ['matchedEntryId'] },
    { columns: ['matchedPartnerId'] },
    { columns: ['inboxItemId'] },
    { columns: ['merchantName'] },
    { columns: ['recurring', 'recurringGroupId'] },
    { columns: ['enrichmentCompleted'] },
  ]
}
