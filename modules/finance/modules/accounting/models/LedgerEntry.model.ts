import { BaseModel, Model } from '@buildlish/core'

/**
 * LedgerEntry — immutable, denormalized read-model of every posted
 * debit/credit. Sibling of JournalLine.
 *
 *   - JournalLine is the *editable* working set on a draft JournalEntry.
 *   - LedgerEntry is the *finalized* fact, written once at post time and
 *     never touched again. Reversals append new LedgerEntry rows with
 *     `isReversal=true`; nothing is mutated.
 *
 * Why both? Reports (TB, P&L, BS, GL, aged AR/AP, partner statement)
 * read this table directly: it's wide enough to satisfy every common
 * query without joining JournalEntry or Account. That gives us the
 * speed of ERPNext's `GL Entry` denorm and the audit guarantees of an
 * append-only log — without giving up Odoo's editable draft journal
 * model. Best of both.
 *
 * Improvements over ERPNext's GL Entry:
 *   - Multi-dim from day one (8 hard dims + customDims jsonb)
 *   - Both entry-currency and company-currency amounts on the same row
 *     so FX-aware reports don't need a second table
 *   - `signedAmount` (debit − credit, company currency) precomputed so
 *     running balance is a single SUM, not a CASE expression
 *   - First-class `entryKind` discriminator (open/post/reverse/close/
 *     adjustment/fx_revaluation/consolidation) so reports can filter
 *     out non-operational rows without a lookup
 */
@Model({
  tableName: 'acc_ledger_entries',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class LedgerEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ─── Source pointers ─────────────────────────────────────────────
    journalEntryId: { type: 'uuid', required: true, reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'RESTRICT' } },
    journalLineId: { type: 'uuid', required: true, reference: { table: 'acc_journal_lines', field: 'id', onDelete: 'RESTRICT' } },
    journalId: { type: 'uuid', required: true, reference: { table: 'acc_journals', field: 'id', onDelete: 'RESTRICT' } },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },
    fiscalYearId: { type: 'uuid', reference: { table: 'acc_fiscal_years', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Accounting fact ────────────────────────────────────────────
    accountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    accountCode: { type: 'string', length: 50, required: true },                // denorm — GL by code lookups
    accountTypeCode: { type: 'string', length: 50 },                            // denorm — TB / P&L / BS grouping

    entryKind: {
      type: 'enum',
      enumName: 'acc_ledger_entry_kind_enum',
      enum: ['opening', 'normal', 'reversal', 'closing', 'adjustment', 'fx_revaluation', 'consolidation', 'reclassification'],
      required: true,
      default: 'normal',
    },

    direction: {
      type: 'enum',
      enumName: 'acc_ledger_direction_enum',
      enum: ['debit', 'credit'],
      required: true,
    },

    postingDate: { type: 'date', required: true },
    postedAt: { type: 'datetime', required: true },

    // Amounts — entry currency
    currencyCode: { type: 'string', length: 3, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    debit: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },
    credit: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },

    // Amounts — company currency (FX snapshot)
    companyCurrencyCode: { type: 'string', length: 3, required: true },
    debitCompany: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },
    creditCompany: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },
    signedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0', required: true },   // debitCompany - creditCompany; running balance = SUM(signedAmount)
    fxRate: { type: 'decimal', precision: 18, scale: 8 },

    // ─── Multi-dim (denorm from JournalLine — same shape) ────────────
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    customDims: { type: 'jsonb' },

    // ─── Tax linkage (denorm) ───────────────────────────────────────
    taxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },
    taxBase: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Reversal / consolidation linkage ───────────────────────────
    isReversal: { type: 'boolean', default: false, required: true },
    reversesEntryId: { type: 'uuid', reference: { table: 'acc_ledger_entries', field: 'id', onDelete: 'SET NULL' } },
    consolidationRunId: { type: 'uuid' },                                       // FK declared in accounting-consolidation module

    // ─── Source document echo (for drill-back) ──────────────────────
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
    voucherCode: { type: 'string', length: 60 },                                // human-readable (INV/2026/00001 etc.)

    description: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['journalEntryId'] },
    { columns: ['journalLineId'], unique: true },                               // 1:1 with JL — guarantees idempotent post
    { columns: ['accountId', 'postingDate'] },                                  // GL detail / running balance
    { columns: ['accountCode', 'postingDate'] },                                // denorm-keyed GL
    { columns: ['accountTypeCode', 'postingDate'] },                            // TB / P&L / BS bucketing
    { columns: ['periodId'] },
    { columns: ['fiscalYearId'] },
    { columns: ['partnerId', 'accountId'] },                                    // aged AR/AP, partner statement
    { columns: ['projectId'] },
    { columns: ['departmentId'] },
    { columns: ['campaignId'] },
    { columns: ['productVariantId'] },
    { columns: ['analyticAccountId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['postingDate'] },
    { columns: ['entryKind', 'postingDate'] },
  ]
}
