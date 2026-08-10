import { BaseModel, Model } from '@buildlish/core'

/**
 * BudgetLine — one target: an Account (or AccountType bucket), bounded
 * by an optional period and an optional dimension (department / project
 * / variant / campaign / analytic / custom). The engine sums matching
 * LedgerEntry rows live to derive `actualAmount`.
 *
 * `periodicity='per_period'` materialises one row per accounting period
 * (12 monthlies for a year). `periodicity='aggregate'` keeps one row
 * for the whole budget window. Choose per how granular your variance
 * report needs to be.
 */
@Model({
  tableName: 'acc_budget_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BudgetLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    budgetId: { type: 'uuid', required: true, reference: { table: 'acc_budgets', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    label: { type: 'string', length: 200 },                                     // human-friendly row name

    // ─── Target dimension(s) ────────────────────────────────────────
    accountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    accountTypeId: { type: 'uuid', reference: { table: 'acc_account_types', field: 'id', onDelete: 'SET NULL' } },                  // bucket budgets (e.g. "all OpEx")
    accountTypeCode: { type: 'string', length: 60 },                            // denorm

    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    customDims: { type: 'jsonb' },                                              // additional filter predicates

    // ─── Time slicing ───────────────────────────────────────────────
    periodicity: {
      type: 'enum',
      enumName: 'acc_budget_line_periodicity_enum',
      enum: ['aggregate', 'per_period'],
      required: true,
      default: 'aggregate',
    },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },                   // populated when per_period
    periodStartDate: { type: 'date' },
    periodEndDate: { type: 'date' },

    // ─── Amounts ────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    plannedAmount: { type: 'decimal', precision: 24, scale: 6, required: true, default: '0' },
    committedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    actualAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    remainingAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    variancePct: { type: 'decimal', precision: 9, scale: 4 },

    direction: {
      type: 'enum',
      enumName: 'acc_budget_line_direction_enum',
      enum: ['expense', 'revenue', 'cash_in', 'cash_out', 'capex', 'volumetric'],
      required: true,
      default: 'expense',
    },

    // ─── Driver-based budgeting ─────────────────────────────────────
    driverFormula: { type: 'jsonb' },                                           // {expr, variables} — recomputes plannedAmount on driver change
    driverInputs: { type: 'jsonb' },                                            // {headcount: 42, customers: 5000} snapshot

    // ─── State (per-line override of budget-level state) ────────────
    isLocked: { type: 'boolean', default: false },                              // approved & frozen
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['budgetId', 'sequence'] },
    { columns: ['accountId'] },
    { columns: ['accountTypeCode'] },
    { columns: ['departmentId'] },
    { columns: ['projectId'] },
    { columns: ['periodId'] },
    { columns: ['periodStartDate', 'periodEndDate'] },
  ]
}
