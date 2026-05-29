/**
 * Posting Engine — public types.
 *
 * A PostingRule converts a domain event (sale confirmed / payment received /
 * stock moved / etc.) into one or more balanced JournalEntry specs.
 *
 *   eventBus.publish('sale:confirmed', { id, totalAmount, ... })
 *      → matching rule fires
 *      → returns JournalEntrySpec[]
 *      → engine validates Σdebit = Σcredit per currency
 *      → engine persists JournalEntry + JournalLine[] and refreshes Account.realtimeBalance
 *
 * Rules MUST be idempotent — the engine fingerprints each (rule, source)
 * pair and refuses to post the same combination twice.
 */

export interface PostingContext {
  /** Event name that fired (e.g. 'sale:confirmed'). */
  event: string
  /** Tenant the source record lives in. */
  tenantId: string
  /** Optional acting user. */
  userId?: string
  /** Optional traceparent for distributed tracing of the resulting entry. */
  traceparent?: string
}

export interface PostingRule {
  /** Stable identifier. Used in the idempotency fingerprint, in logs, and
   *  by users who want to deactivate one rule without disabling a whole module. */
  code: string

  /** Event name(s) this rule responds to. Glob `*` is allowed (`sale:*`). */
  events: string[]

  /** Human description for the admin UI. */
  description?: string

  /**
   * Optional gate — return false to skip this rule for the current event.
   * Use for "only post if state moves into X" checks.
   */
  matches?: (payload: any, ctx: PostingContext) => boolean | Promise<boolean>

  /**
   * Build the journal entry specs for this source. The engine validates
   * + persists. Return an empty array to no-op.
   */
  build: (payload: any, ctx: PostingContext) => Promise<JournalEntrySpec[]>

  /**
   * Priority — lower runs first when multiple rules match the same event.
   * Defaults to 100.
   */
  priority?: number
}

export interface JournalEntrySpec {
  /** Journal code (e.g. 'SAL', 'PUR', 'BNK-USD'). The engine resolves to id. */
  journalCode: string

  /** Entry date — defaults to "now". */
  entryDate?: Date | string

  /** Free narration shown to humans. */
  narration?: string

  /** External reference (customer PO, invoice no, etc.). */
  reference?: string

  /** Currency this entry is denominated in. Defaults to journal currency. */
  currencyCode?: string

  /** Source document — used for idempotency + drill-back. */
  sourceModel: string
  sourceRecordId: string

  /** The lines. Must balance per currency: Σdebit == Σcredit. */
  lines: JournalLineSpec[]
}

export interface JournalLineSpec {
  /** Account by id, by code, OR by symbolic purpose. Resolution order:
   *  accountId (literal) > accountCode (CoA lookup) > accountPurpose
   *  (AccountPurpose binding, narrowed by partner/category/company/currency).
   *  Posting rules SHOULD prefer purposes — they survive CoA changes. */
  accountId?: string
  accountCode?: string
  accountPurpose?: string

  /** Optional product category — narrows AccountPurpose resolution (e.g.
   *  a per-category COGS account). Falls back to product's category if
   *  productVariantId is set and this isn't. */
  productCategoryId?: string

  /** Description for this specific line (per-line narration). */
  description?: string

  /** Exactly one of debit/credit is > 0. Both being 0 is allowed for memo lines. */
  debit?: number | string
  credit?: number | string

  /** Currency override per line (rare — usually entry-wide). */
  currencyCode?: string

  // Multi-dim tags
  partnerId?: string
  projectId?: string
  departmentId?: string
  branchId?: string
  productVariantId?: string
  campaignId?: string
  analyticAccountId?: string
  customDims?: Record<string, any>

  // Tax linkage
  taxId?: string
  taxBase?: number | string
}

export type JournalEntryResult =
  | { status: 'posted'; entryId: string; entryName: string }
  | { status: 'skipped'; reason: string }
  | { status: 'failed'; error: string }
