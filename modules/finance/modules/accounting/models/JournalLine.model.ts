import { BaseModel, Model } from '@buildlish/core'

/**
 * Journal Line — the atomic ledger fact.
 *
 *   - Source of truth for every dollar. The GL is a VIEW over this table,
 *     not a separate table. No nightly "close" needed; balances are
 *     always current.
 *   - Multi-dimensional: every line carries account, partner, project,
 *     department, product/variant, campaign, and a free customDims jsonb.
 *     Reports pivot on any of these natively.
 *   - Currency-safe: amounts are stored in BOTH the entry currency and
 *     the company currency, alongside the FX rate snapshot.
 *
 * Posting flow:
 *   1. App writes draft lines under a draft JournalEntry.
 *   2. On `post`, the engine validates Σdebit = Σcredit (per currency),
 *      then flips entry.state to 'posted', stamps postedAt, and emits
 *      `accounting:posted` for the dashboards/anomaly agent.
 *   3. Account.realtimeBalance refreshes in the same transaction.
 */
@Model({
  tableName: 'acc_journal_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JournalLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    entryId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'CASCADE' },
    },
    journalId: { type: 'uuid', required: true, reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },            // denorm for fast queries
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },                             // denorm
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    entryDate: { type: 'date', required: true },            // denorm (entry's date)

    accountId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' },
    },

    description: { type: 'string', length: 500 },

    // Amounts in entry currency
    currencyCode: { type: 'string', length: 3, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    debit: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },
    credit: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },

    // Same amounts converted to company currency (with FX snapshot)
    companyCurrencyCode: { type: 'string', length: 3 },
    debitCompany: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    creditCompany: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },

    // Multi-dimensional analytics — every line is pivotable on any of these.
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    customDims: { type: 'jsonb' },                          // free-form per-tenant dimensions

    // Tax linkage
    taxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },
    taxBase: { type: 'decimal', precision: 24, scale: 6 },

    // Reconciliation (matched against bank/payment/invoice)
    reconciledAt: { type: 'datetime' },
    reconciliationId: { type: 'uuid', reference: { table: 'acc_reconciliations', field: 'id', onDelete: 'SET NULL' } },
    matchedLineIds: { type: 'jsonb' },                      // [other journal_line ids forming the match group]

    // Source document echo (entry has it too — denormalised for queries)
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['entryId'] },
    { columns: ['accountId'] },
    { columns: ['entryDate'] },
    { columns: ['accountId', 'entryDate'] },                  // GL detail / running balance scan
    { columns: ['partnerId'] },
    { columns: ['projectId'] },
    { columns: ['campaignId'] },
    { columns: ['productVariantId'] },
    { columns: ['analyticAccountId'] },
    { columns: ['reconciliationId'] },
    { columns: ['taxId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
  ]
}
