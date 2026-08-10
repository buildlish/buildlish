import { BaseModel, Model } from '@buildlish/core'

/**
 * Budget — a named, time-bounded set of spending/revenue targets.
 *
 * Better than Odoo's `account.budget.post` + `crossovered.budget`:
 *   - Single doc — no double-table dance for plan vs lines.
 *   - First-class `budgetStyle` (annual / quarterly_rolling / rolling_12m
 *     / zero_based / project_based / driver_based) — affects how the
 *     engine recomputes when a period rolls.
 *   - Native top-down vs bottom-up flag with `parentBudgetId` so
 *     consolidated budgets are linked at the row level.
 *   - Revisions are immutable snapshots in `acc_budget_revisions` —
 *     "what did we say in Jan vs the revised Q2 plan?" is a single
 *     query, not a chatter trawl.
 */
@Model({
  tableName: 'acc_budgets',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Budget extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // BUD-FY26-OPS
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    budgetStyle: {
      type: 'enum',
      enumName: 'acc_budget_style_enum',
      enum: ['annual', 'quarterly', 'monthly', 'rolling_12m', 'rolling_18m', 'zero_based', 'project_based', 'driver_based'],
      required: true,
      default: 'annual',
    },

    direction: {
      type: 'enum',
      enumName: 'acc_budget_direction_enum',
      enum: ['top_down', 'bottom_up', 'hybrid'],
      default: 'bottom_up',
    },

    fiscalYearId: { type: 'uuid', reference: { table: 'acc_fiscal_years', field: 'id', onDelete: 'SET NULL' } },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },

    // ─── Scope (defaults; lines can override) ───────────────────────
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },

    parentBudgetId: { type: 'uuid', reference: { table: 'acc_budgets', field: 'id', onDelete: 'SET NULL' } },         // consolidated tree
    parentPath: { type: 'string', length: 1000 },

    // ─── Currency ───────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Aggregates (cached; computed by engine) ────────────────────
    totalPlannedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalCommittedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },    // PO / contract
    totalActualAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },       // posted ledger
    totalRemainingAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    overallVariancePct: { type: 'decimal', precision: 9, scale: 4 },

    // ─── Alerts ─────────────────────────────────────────────────────
    warnAtPct: { type: 'decimal', precision: 5, scale: 2, default: '80.00' },
    blockAtPct: { type: 'decimal', precision: 5, scale: 2, default: '100.00' },
    enforceCommitments: { type: 'boolean', default: false },                    // block POs when blockAtPct hit

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_budget_state_enum',
      enum: ['draft', 'in_review', 'approved', 'active', 'revised', 'closed', 'archived'],
      required: true,
      default: 'draft',
    },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    currentRevisionId: { type: 'uuid' },                                        // FK declared in BudgetRevision

    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerUserIds: { type: 'jsonb' },                                         // [user ids]

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['fiscalYearId'] },
    { columns: ['departmentId'] },
    { columns: ['projectId'] },
    { columns: ['parentBudgetId'] },
    { columns: ['startDate', 'endDate'] },
  ]
}
