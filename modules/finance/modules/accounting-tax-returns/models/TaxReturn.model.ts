import { BaseModel, Model } from '@buildlish/core'

/**
 * TaxReturn — an instance of a TaxReturnTemplate for a specific period.
 * Generates TaxReturnLine rows by running each box's filter against
 * the LedgerEntry log. Adjustments and supersession kept on separate tables.
 */
@Model({
  tableName: 'acc_tax_returns',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TaxReturn extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', length: 300 },
    templateId: { type: 'uuid', required: true, reference: { table: 'acc_tax_return_templates', field: 'id', onDelete: 'RESTRICT' } },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    taxpayerNumber: { type: 'string', length: 60 },
    taxpayerName: { type: 'string', length: 300 },

    periodStartDate: { type: 'date', required: true },
    periodEndDate: { type: 'date', required: true },
    filingDeadline: { type: 'date' },
    countryCode: { type: 'string', length: 2 },
    jurisdictionCode: { type: 'string', length: 20 },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_tax_return_state_enum',
      enum: ['draft', 'computing', 'computed', 'ready_for_review', 'reviewed', 'submitted', 'accepted', 'rejected', 'amended', 'paid', 'closed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    computedAt: { type: 'datetime' },
    reviewedAt: { type: 'datetime' },
    reviewedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    submittedAt: { type: 'datetime' },
    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Totals ─────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    netTaxPayable: { type: 'decimal', precision: 24, scale: 6 },                                // > 0 owed, < 0 refund
    totalSales: { type: 'decimal', precision: 24, scale: 6 },
    totalPurchases: { type: 'decimal', precision: 24, scale: 6 },
    totalOutputTax: { type: 'decimal', precision: 24, scale: 6 },
    totalInputTax: { type: 'decimal', precision: 24, scale: 6 },
    totalAdjustments: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    paidAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    refundClaimedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Settlement ─────────────────────────────────────────────────
    paymentJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    settlementInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },

    // ─── Amendment linkage ─────────────────────────────────────────
    supersedesReturnId: { type: 'uuid', reference: { table: 'acc_tax_returns', field: 'id', onDelete: 'SET NULL' } },          // the original this amends
    isAmendment: { type: 'boolean', default: false },
    amendmentReason: { type: 'text' },

    // ─── Snapshot (immutable once submitted) ────────────────────────
    boxSnapshot: { type: 'jsonb' },                                                              // {boxCode: amount}
    supportingDocumentRefs: { type: 'jsonb' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['templateId', 'periodEndDate'] },
    { columns: ['state'] },
    { columns: ['companyId', 'periodEndDate'] },
    { columns: ['filingDeadline', 'state'] },
    { columns: ['supersedesReturnId'] },
  ]
}
