import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpenseCardTxn — a transaction on a corporate ExpenseCard, fetched
 * from the issuer. The employee receives a notification and is asked
 * to attach a receipt + pull the txn into an ExpenseClaim line.
 */
@Model({
  tableName: 'acc_expense_card_txns',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseCardTxn extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cardId: { type: 'uuid', required: true, reference: { table: 'acc_expense_cards', field: 'id', onDelete: 'CASCADE' } },
    providerTxnId: { type: 'string', length: 200 },                                                // dedup
    authorizationId: { type: 'string', length: 200 },

    txnDate: { type: 'date', required: true },
    postedDate: { type: 'date' },

    merchantName: { type: 'string', length: 200 },
    merchantMccCode: { type: 'string', length: 10 },
    merchantCity: { type: 'string', length: 100 },
    merchantCountryCode: { type: 'string', length: 2 },

    rawDescription: { type: 'string', length: 500 },

    // ─── Amount ─────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    settledCurrencyCode: { type: 'string', length: 3 },
    settledAmount: { type: 'decimal', precision: 24, scale: 6 },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },

    txnKind: {
      type: 'enum',
      enumName: 'acc_expense_card_txn_kind_enum',
      enum: ['purchase', 'refund', 'fee', 'chargeback', 'reversal', 'atm_withdrawal'],
      required: true,
      default: 'purchase',
    },

    // ─── Receipt + claim linkage ───────────────────────────────────
    receiptDocumentId: { type: 'uuid', reference: { table: 'doc_documents', field: 'id', onDelete: 'SET NULL' } },
    inboxItemId: { type: 'uuid', reference: { table: 'acc_inbox_items', field: 'id', onDelete: 'SET NULL' } },
    expenseLineId: { type: 'uuid', reference: { table: 'acc_expense_lines', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'acc_expense_card_txn_state_enum',
      enum: ['pending_receipt', 'matched_to_claim', 'reimbursed_via_claim', 'disputed', 'voided', 'ignored'],
      required: true,
      default: 'pending_receipt',
    },

    // ─── AI ─────────────────────────────────────────────────────────
    aiSuggestedPolicyId: { type: 'uuid', reference: { table: 'acc_expense_policies', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    aiConfidence: { type: 'decimal', precision: 5, scale: 4 },
  }

  static indexes = [
    { columns: ['cardId', 'txnDate'] },
    { columns: ['providerTxnId'] },
    { columns: ['state'] },
    { columns: ['expenseLineId'] },
    { columns: ['receiptDocumentId'] },
  ]
}
