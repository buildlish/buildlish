import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * AccReceipt — one inbound receipt / vendor invoice / bill / expense
 * document, in whatever state of processing. Holds the source
 * attachment reference, extracted line items, proposed coding, and the
 * final linked ledger record.
 *
 * The extraction and coding *decisions* live on `ai_suggestions` (via
 * `latestExtractionSuggestionId` and `latestCodingSuggestionId`); this
 * table holds the accountant-visible state and the concrete data.
 */
@Model({
  tableName: 'acc_receipts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Inbound receipt/invoice/bill: OCR-extracted lines + AI-proposed coding + final ledger link.',
    module: 'accounting-receipts',
    nameField: 'code',
    summaryFields: ['code', 'vendorName', 'documentDate', 'totalAmount', 'currencyCode', 'state', 'extractionConfidence'],
  },
})
export class AccReceipt extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },

    /** Provenance — how did this document arrive. */
    inboxChannelId: { type: 'uuid', reference: { table: 'acc_receipt_inbox_channels', field: 'id', onDelete: 'SET NULL' } },
    inboxItemId: { type: 'uuid', reference: { table: 'acc_inbox_items', field: 'id', onDelete: 'SET NULL' } },
    submittedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    submittedByEmail: { type: 'string', length: 300 },
    submittedAt: { type: 'datetime', required: true, default: 'NOW()' },
    sourceKind: {
      type: 'enum',
      enumName: 'acc_receipt_source_kind_enum',
      enum: ['email_attachment', 'mobile_photo', 'mobile_scan', 'drive_sync', 'whatsapp_forward', 'slack_upload', 'web_upload', 'browser_extension', 'api', 'manual_entry', 'imported_bill'],
      default: 'email_attachment',
    },
    documentAttachmentId: { type: 'uuid', reference: { table: 'attachments', field: 'id', onDelete: 'SET NULL' } },
    documentId: { type: 'uuid', reference: { table: 'documents_documents', field: 'id', onDelete: 'SET NULL' } },
    originalFileUrl: { type: 'string', length: 1000 },
    originalFileName: { type: 'string', length: 300 },
    originalFileMimeType: { type: 'string', length: 200 },
    originalFileSizeBytes: { type: 'integer' },
    fileHash: { type: 'string', length: 128 },
    pageCount: { type: 'integer' },

    receiptKind: {
      type: 'enum',
      enumName: 'acc_receipt_kind_enum',
      enum: ['expense_receipt', 'vendor_invoice', 'vendor_credit_note', 'utility_bill', 'travel_receipt', 'meal_receipt', 'fuel_receipt', 'parking_receipt', 'toll_receipt', 'accommodation_receipt', 'subscription_receipt', 'legal_invoice', 'freight_invoice', 'per_diem_summary', 'other'],
      default: 'expense_receipt',
    },
    documentDate: { type: 'date' },
    dueDate: { type: 'date' },
    vendorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    vendorName: { type: 'string', length: 300 },
    vendorTaxNumber: { type: 'string', length: 100 },
    vendorAddress: { type: 'string', length: 500 },
    vendorCountry: { type: 'string', length: 2 },
    documentNumber: { type: 'string', length: 100 },
    poReference: { type: 'string', length: 100 },
    paymentReference: { type: 'string', length: 200 },

    /** Financial summary — flat, editable by the reviewer. */
    subtotalAmount: { type: 'decimal', precision: 18, scale: 4 },
    taxAmount: { type: 'decimal', precision: 18, scale: 4 },
    discountAmount: { type: 'decimal', precision: 18, scale: 4 },
    tipAmount: { type: 'decimal', precision: 18, scale: 4 },
    shippingAmount: { type: 'decimal', precision: 18, scale: 4 },
    totalAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    fxRateToBookCurrency: { type: 'decimal', precision: 18, scale: 8 },
    totalAmountInBookCurrency: { type: 'decimal', precision: 18, scale: 4 },
    bookCurrencyCode: { type: 'string', length: 3 },
    paymentMethod: { type: 'string', length: 100 },
    isReimbursable: { type: 'boolean', default: false },
    isBillableToClient: { type: 'boolean', default: false },
    billableProjectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },

    /** Extracted structured lines. */
    extractedLinesJson: { type: 'jsonb', help: 'Array of {description, quantity, unitPrice, lineTotal, taxRate, categoryHint, proposedAccountId, proposedDimensionsJson}.' },
    extractedTaxLinesJson: { type: 'jsonb' },
    extractedPaymentTermsText: { type: 'string', length: 500 },
    extractionCoveragePct: { type: 'decimal', precision: 5, scale: 2, help: 'How much of the document the extractor could parse.' },

    /** Coding proposal. Concrete fields for the accepted state; the full proposal (with alternatives + reasoning) lives on ai_suggestions. */
    proposedAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    proposedDimensionsJson: { type: 'jsonb' },
    proposedTaxCodeId: { type: 'uuid', reference: { table: 'acc_tax_codes', field: 'id', onDelete: 'SET NULL' } },
    proposedProjectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    proposedCostCenterId: { type: 'uuid', reference: { table: 'acc_cost_centers', field: 'id', onDelete: 'SET NULL' } },
    proposedDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    proposedBookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'SET NULL' } },

    latestExtractionRunId: { type: 'uuid', reference: { table: 'acc_receipt_extraction_runs', field: 'id', onDelete: 'SET NULL' } },
    latestExtractionSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    latestCodingSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    extractionConfidence: { type: 'decimal', precision: 4, scale: 3 },
    codingConfidence: { type: 'decimal', precision: 4, scale: 3 },
    matchedLearnedPatternId: { type: 'uuid', reference: { table: 'acc_receipt_vendor_codings', field: 'id', onDelete: 'SET NULL' } },
    isDuplicateSuspect: { type: 'boolean', default: false },
    duplicateOfReceiptId: { type: 'uuid', reference: { table: 'acc_receipts', field: 'id', onDelete: 'SET NULL' } },

    /** Policy checks. */
    policyViolationsJson: { type: 'jsonb' },
    hasPolicyViolation: { type: 'boolean', default: false },
    missingRequiredFieldsJson: { type: 'jsonb' },

    /** Lifecycle. */
    state: {
      type: 'enum',
      enumName: 'acc_receipt_state_enum',
      enum: [
        'received',
        'ocr_queued', 'ocr_in_progress', 'ocr_failed',
        'extracted_awaiting_coding',
        'coding_proposed_awaiting_review',
        'awaiting_manager_approval', 'awaiting_finance_approval',
        'human_approved', 'auto_applied',
        'human_edited', 'human_rejected',
        'linked_to_bill', 'linked_to_expense_claim', 'linked_to_journal_entry',
        'archived_no_action', 'duplicate_ignored', 'quarantined_policy_violation',
        'spam',
      ],
      required: true,
      default: 'received',
    },

    /** Final result. */
    resolvedBillId: { type: 'uuid', reference: { table: 'acc_bills', field: 'id', onDelete: 'SET NULL' } },
    resolvedExpenseClaimId: { type: 'uuid', reference: { table: 'acc_expense_claims', field: 'id', onDelete: 'SET NULL' } },
    resolvedJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    resolvedAppliedActionId: { type: 'uuid', reference: { table: 'acc_copilot_applied_actions', field: 'id', onDelete: 'SET NULL' } },
    resolvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    resolvedAt: { type: 'datetime' },

    /** Optional link to a bank feed line (paid on card). */
    matchedBankFeedTransactionId: { type: 'uuid', reference: { table: 'acc_bank_feed_transactions', field: 'id', onDelete: 'SET NULL' } },

    tags: { type: 'tags' },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'submittedAt'] },
    { columns: ['vendorContactId'] },
    { columns: ['submittedByEmployeeId'] },
    { columns: ['inboxChannelId', 'submittedAt'] },
    { columns: ['fileHash'] },
    { columns: ['documentNumber', 'vendorContactId'] },
    { columns: ['latestCodingSuggestionId'] },
    { columns: ['duplicateOfReceiptId'] },
    { columns: ['resolvedBillId'] },
    { columns: ['resolvedExpenseClaimId'] },
    { columns: ['matchedBankFeedTransactionId'] },
  ]

  static async actionApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'human_approved', resolvedAt: now })
      eventBus.emit('accounting-receipts:approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'human_rejected', resolvedAt: now, notes: reason })
      eventBus.emit('accounting-receipts:rejected', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) rejected`, type: 'warning' as const }
  }

  static async actionMarkDuplicate(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'duplicate_ignored', isDuplicateSuspect: true })
      eventBus.emit('accounting-receipts:mark_duplicate', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) marked duplicate`, type: 'warning' as const }
  }
}
