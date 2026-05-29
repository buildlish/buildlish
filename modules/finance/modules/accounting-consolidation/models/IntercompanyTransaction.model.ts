import { BaseModel, Model } from '@buildlish/core'

/**
 * IntercompanyTransaction — a single business event between two
 * entities in the same group. Captures both sides of the entry (the
 * AR on Entity A and the AP on Entity B) so the consolidation engine
 * can eliminate the pair cleanly.
 *
 * Created either:
 *   - explicitly via cross-entity invoice/payment workflows
 *   - or detected by a scan over IC accounts at consolidation time
 */
@Model({
  tableName: 'acc_intercompany_transactions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class IntercompanyTransaction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    transactionKind: {
      type: 'enum',
      enumName: 'acc_intercompany_txn_kind_enum',
      enum: ['sale_purchase', 'loan', 'dividend', 'royalty', 'management_fee', 'shared_service', 'transfer_pricing', 'capital_injection', 'other'],
      required: true,
    },

    // ─── Sides ──────────────────────────────────────────────────────
    sellerCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    buyerCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    sellerInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    buyerBillId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    sellerJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    buyerJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    transactionDate: { type: 'date', required: true },

    // ─── Money (in each side's currency + group presentation) ──────
    sellerCurrencyCode: { type: 'string', length: 3 },
    sellerAmount: { type: 'decimal', precision: 24, scale: 6 },
    buyerCurrencyCode: { type: 'string', length: 3 },
    buyerAmount: { type: 'decimal', precision: 24, scale: 6 },
    groupCurrencyCode: { type: 'string', length: 3 },
    groupAmount: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Reconciliation across the pair ────────────────────────────
    matchState: {
      type: 'enum',
      enumName: 'acc_intercompany_match_state_enum',
      enum: ['unmatched', 'partially_matched', 'matched', 'imbalanced', 'fx_difference', 'disputed', 'eliminated'],
      required: true,
      default: 'unmatched',
    },
    imbalanceAmount: { type: 'decimal', precision: 24, scale: 6 },
    imbalanceReason: { type: 'string', length: 300 },

    // ─── Linkage to elimination ────────────────────────────────────
    eliminationId: { type: 'uuid', reference: { table: 'acc_intercompany_eliminations', field: 'id', onDelete: 'SET NULL' } },

    isMarginInInventory: { type: 'boolean', default: false },                                     // requires extra elimination for unrealized profit
    unrealizedMarginAmount: { type: 'decimal', precision: 24, scale: 6 },

    description: { type: 'string', length: 500 },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sellerCompanyId', 'buyerCompanyId', 'transactionDate'] },
    { columns: ['matchState'] },
    { columns: ['transactionKind'] },
    { columns: ['eliminationId'] },
  ]
}
