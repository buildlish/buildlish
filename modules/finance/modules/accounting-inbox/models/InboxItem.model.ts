import { BaseModel, Model } from '@buildlish/core'

/**
 * InboxItem — one document that arrived via Magic Inbox: a forwarded
 * email receipt, an uploaded PDF, a scanned image, an attachment from
 * a connected Gmail/Outlook mailbox.
 *
 * The pipeline:
 *   1. Arrival → state='received', file persisted, raw email saved.
 *   2. OCR/AI → state='analyzing', fields extracted (amount, date,
 *      vendor, taxAmount, line items).
 *   3. Match → state='suggested_match' (MatchCandidate rows created)
 *      or 'no_match'.
 *   4. Human approval → state='matched' (linked to BankStatementLine
 *      or Invoice or new Bill) or 'done'.
 *
 * Better than Midday's `inbox` table:
 *   - Promoted OCR fields are typed (decimal/date) not strings.
 *   - `documentKind` discriminates receipt / vendor_bill / invoice /
 *     bank_statement / credit_note / contract — different downstreams.
 *   - `extractionConfidence` (jsonb per-field) lets the UI highlight
 *     low-confidence cells for review.
 *   - `linkedItemKind` + `linkedItemId` are polymorphic, so an inbox
 *     row can resolve to a BankStatementLine, an Invoice, a Bill, a
 *     Payment, an Asset capitalisation, or stay free-floating.
 */
@Model({
  tableName: 'acc_inbox_items',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class InboxItem extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 60, unique: true },                         // INB-2026-00001

    // ─── Arrival channel ───────────────────────────────────────────
    sourceChannel: {
      type: 'enum',
      enumName: 'acc_inbox_source_channel_enum',
      enum: ['email_forward', 'gmail_oauth', 'outlook_oauth', 'imap', 'manual_upload', 'mobile_capture', 'whatsapp', 'telegram', 'api', 'mcp_agent'],
      required: true,
    },
    connectionId: { type: 'uuid', reference: { table: 'acc_inbox_connections', field: 'id', onDelete: 'SET NULL' } },

    senderEmail: { type: 'string', length: 200 },
    senderName: { type: 'string', length: 200 },
    senderDomain: { type: 'string', length: 200 },
    forwardedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    emailSubject: { type: 'string', length: 500 },
    emailMessageId: { type: 'string', length: 300 },                            // RFC 5322 Message-ID — dedup key
    rawEmailRef: { type: 'string', length: 500 },                               // pointer into object store

    // ─── File ──────────────────────────────────────────────────────
    fileName: { type: 'string', length: 300 },
    filePath: { type: 'string', length: 500 },                                  // object-store path
    fileSize: { type: 'integer' },
    mimeType: { type: 'string', length: 100 },
    pageCount: { type: 'integer' },                                             // PDFs
    previewUrl: { type: 'string', length: 500 },

    // ─── Document kind ─────────────────────────────────────────────
    documentKind: {
      type: 'enum',
      enumName: 'acc_inbox_document_kind_enum',
      enum: ['unknown', 'receipt', 'vendor_bill', 'invoice', 'credit_note', 'debit_note', 'bank_statement', 'contract', 'tax_form', 'asset_purchase', 'expense_claim', 'payment_proof'],
      default: 'unknown',
      required: true,
    },

    // ─── Pipeline state ────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_inbox_state_enum',
      enum: ['received', 'queued', 'analyzing', 'extracted', 'suggested_match', 'no_match', 'pending_review', 'matched', 'posted', 'archived', 'rejected', 'duplicate', 'spam'],
      required: true,
      default: 'received',
    },

    receivedAt: { type: 'datetime', required: true },
    analyzedAt: { type: 'datetime' },
    matchedAt: { type: 'datetime' },
    postedAt: { type: 'datetime' },

    // ─── Extracted fields (promoted from OCR) ──────────────────────
    extractedVendorName: { type: 'string', length: 300 },
    extractedVendorVatId: { type: 'string', length: 60 },
    extractedDocumentNumber: { type: 'string', length: 100 },
    extractedDate: { type: 'date' },
    extractedDueDate: { type: 'date' },
    extractedSubtotal: { type: 'decimal', precision: 24, scale: 6 },
    extractedTaxAmount: { type: 'decimal', precision: 24, scale: 6 },
    extractedTaxRate: { type: 'decimal', precision: 9, scale: 4 },
    extractedTotalAmount: { type: 'decimal', precision: 24, scale: 6 },
    extractedCurrencyCode: { type: 'string', length: 3 },
    extractedLineItems: { type: 'jsonb' },                                      // [{desc, qty, unitPrice, total}]
    extractedTaxBreakdown: { type: 'jsonb' },                                   // [{code, rate, base, tax}]
    extractedPaymentTerms: { type: 'string', length: 300 },
    extractedBankDetails: { type: 'jsonb' },                                    // {iban, swift, account}
    extractionConfidence: { type: 'jsonb' },                                    // {vendorName: 0.97, total: 0.99, …}

    // ─── AI metadata ───────────────────────────────────────────────
    aiModelId: { type: 'string', length: 100 },                                 // 'claude-opus-4.7', 'gpt-4o', 'tesseract'
    aiTokensUsed: { type: 'integer' },
    aiNotes: { type: 'text' },
    aiSuggestedCategoryId: { type: 'uuid', reference: { table: 'acc_account_types', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // ─── Resolution (polymorphic) ──────────────────────────────────
    linkedItemKind: {
      type: 'enum',
      enumName: 'acc_inbox_linked_kind_enum',
      enum: ['none', 'bank_statement_line', 'invoice', 'bill', 'payment', 'capital_asset', 'expense_claim', 'journal_entry'],
      default: 'none',
    },
    linkedItemId: { type: 'uuid' },
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    // ─── Duplication detection ─────────────────────────────────────
    contentHash: { type: 'string', length: 100 },                               // sha256(file)
    duplicateOfItemId: { type: 'uuid', reference: { table: 'acc_inbox_items', field: 'id', onDelete: 'SET NULL' } },

    // ─── Review queue ──────────────────────────────────────────────
    assignedToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerNotes: { type: 'string', length: 1000 },
    priority: {
      type: 'enum',
      enumName: 'acc_inbox_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },

    tags: { type: 'jsonb' },                                                    // ['travel','q2-audit']
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'receivedAt'] },
    { columns: ['documentKind', 'state'] },
    { columns: ['senderEmail'] },
    { columns: ['senderDomain'] },
    { columns: ['emailMessageId'] },
    { columns: ['contentHash'] },
    { columns: ['linkedItemKind', 'linkedItemId'] },
    { columns: ['bankStatementLineId'] },
    { columns: ['invoiceId'] },
    { columns: ['assignedToUserId', 'state'] },
    { columns: ['extractedDate'] },
  ]
}
