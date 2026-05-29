import { BaseModel, Model } from '@buildlish/core'

/**
 * BookPolicy — declarative per-book transforms. Same business event
 * (e.g. revenue invoice posted) can be ratable monthly in the IFRS
 * book, point-in-time in the management book, deferred-until-paid in
 * the tax book.
 *
 * The PostingEngine reads applicable policies for each active book
 * before writing JournalLines.
 */
@Model({
  tableName: 'acc_book_policies',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BookPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    bookId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_books', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60 },                       // 'revenue_recognition','depreciation','lease_classification'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    policyDomain: {
      type: 'enum',
      enumName: 'acc_book_policy_domain_enum',
      enum: ['revenue_recognition', 'depreciation', 'lease_classification', 'fx_revaluation', 'inventory_valuation', 'tax_treatment', 'capitalization_threshold', 'impairment', 'goodwill_amortization', 'pension', 'stock_based_comp', 'r_and_d', 'borrowing_cost', 'segment_allocation'],
      required: true,
    },

    // ─── Declarative settings (engine reads these) ────────────────
    settings: { type: 'jsonb', required: true },
    /**
     * revenue_recognition:
     *   { default: 'ratable_monthly' | 'point_in_time' | 'over_time_input' | 'deferred_until_paid' }
     * depreciation:
     *   { default: 'straight_line', componentAccounting: true, residualValuePct: 5 }
     * lease_classification:
     *   { single_model: true } // IFRS 16 vs ASC 842 dual
     * inventory_valuation:
     *   { method: 'fifo' | 'wac' | 'lifo' | 'specific_lot' | 'standard' }
     * tax_treatment:
     *   { bonus_depreciation_pct: 100, sec_179_cap: 1160000 }
     */

    // ─── Scope (when policy doesn't apply universally) ────────────
    scopeFilter: { type: 'jsonb' },                                              // [{accountTypeCode:'asset_fixed_*'}]
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    isActive: { type: 'boolean', default: true, required: true },
    priority: { type: 'integer', default: 100 },                                 // overrides default policy

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['bookId', 'policyDomain'] },
    { columns: ['bookId', 'code'] },
    { columns: ['isActive', 'priority'] },
  ]
}
