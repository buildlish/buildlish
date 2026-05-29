import { BaseModel, Model } from '@buildlish/core'

/**
 * AccountingBook — a parallel set of books with its own accounting
 * policies. Every company has at minimum a `primary` book; multi-GAAP
 * tenants add secondaries (IFRS book, US GAAP book, tax book, mgmt book).
 *
 * The same business event (e.g. a revenue invoice) posts to *every*
 * active book the company subscribes to — but with per-book transforms
 * driven by BookPolicy and BookMapping rows.
 */
@Model({
  tableName: 'acc_accounting_books',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AccountingBook extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    bookKind: {
      type: 'enum',
      enumName: 'acc_accounting_book_kind_enum',
      enum: ['primary', 'secondary_gaap', 'tax_book', 'management', 'statutory_local', 'consolidation', 'sustainability', 'shadow', 'budget_book'],
      required: true,
      default: 'primary',
    },

    standardsBasis: {
      type: 'enum',
      enumName: 'acc_accounting_book_standards_basis_enum',
      enum: ['ifrs', 'us_gaap', 'uk_gaap', 'ind_as', 'socpa', 'egas', 'local_gaap', 'tax_jurisdiction', 'managerial', 'cash_basis', 'modified_cash', 'mixed'],
      required: true,
      default: 'ifrs',
    },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    presentationCurrencyCode: { type: 'string', length: 3, required: true },
    functionalCurrencyCode: { type: 'string', length: 3 },

    fiscalYearOffsetMonths: { type: 'integer', default: 0 },                     // tax book may run Apr–Mar
    isPrimary: { type: 'boolean', default: false },
    isStatutory: { type: 'boolean', default: false },

    // ─── Behaviour ────────────────────────────────────────────────
    chartOfAccountsId: { type: 'uuid' },                                         // optional separate CoA
    journalScopeFilter: { type: 'jsonb' },                                       // [{exclude:['mgmt_only']}, …]
    cashOrAccrual: {
      type: 'enum',
      enumName: 'acc_accounting_book_basis_enum',
      enum: ['accrual', 'cash', 'modified_cash'],
      default: 'accrual',
    },

    // ─── Period control ────────────────────────────────────────────
    softCloseAt: { type: 'date' },
    hardCloseAt: { type: 'date' },

    state: {
      type: 'enum',
      enumName: 'acc_accounting_book_state_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      required: true,
      default: 'draft',
    },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId', 'state'] },
    { columns: ['bookKind', 'standardsBasis'] },
  ]
}
