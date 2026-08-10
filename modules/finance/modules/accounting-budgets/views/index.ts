type FM = Record<string, any>
const MOD = 'accounting-budgets'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const budgetFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  budgetStyle: { type: 'enum' }, direction: { type: 'enum' },
  fiscalYearId: { type: 'many2one', reference: 'acc_fiscal_years' },
  startDate: { type: 'date' }, endDate: { type: 'date' },
  companyId: { type: 'many2one', reference: 'companies' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  projectId: { type: 'many2one', reference: 'projects' },
  parentBudgetId: { type: 'many2one', reference: 'acc_budgets' },
  currencyCode: { type: 'string' }, currencyId: { type: 'many2one', reference: 'currencies' },
  totalPlannedAmount: { type: 'decimal', readonly: true }, totalActualAmount: { type: 'decimal', readonly: true },
  totalCommittedAmount: { type: 'decimal', readonly: true }, totalRemainingAmount: { type: 'decimal', readonly: true },
  overallVariancePct: { type: 'decimal', readonly: true },
  warnAtPct: { type: 'decimal' }, blockAtPct: { type: 'decimal' }, enforceCommitments: { type: 'boolean' },
  state: { type: 'enum' }, approvedByUserId: { type: 'many2one', reference: 'users' },
  approvedAt: { type: 'datetime', readonly: true },
  ownerUserId: { type: 'many2one', reference: 'users' },
}
const budgetLineFields: FM = {
  budgetId: { type: 'many2one', reference: 'acc_budgets' }, sequence: { type: 'integer' }, label: { type: 'string' },
  accountId: { type: 'many2one', reference: 'acc_accounts' },
  accountTypeId: { type: 'many2one', reference: 'acc_account_types' },
  partnerId: { type: 'many2one', reference: 'contacts' },
  projectId: { type: 'many2one', reference: 'projects' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  productVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  campaignId: { type: 'many2one', reference: 'marketing_campaigns' },
  periodicity: { type: 'enum' }, periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  periodStartDate: { type: 'date' }, periodEndDate: { type: 'date' },
  currencyCode: { type: 'string' }, plannedAmount: { type: 'decimal' },
  committedAmount: { type: 'decimal', readonly: true }, actualAmount: { type: 'decimal', readonly: true },
  remainingAmount: { type: 'decimal', readonly: true }, variancePct: { type: 'decimal', readonly: true },
  direction: { type: 'enum' }, isLocked: { type: 'boolean' }, notes: { type: 'string' },
}
const budgetRevFields: FM = {
  budgetId: { type: 'many2one', reference: 'acc_budgets' }, revisionNumber: { type: 'integer' },
  label: { type: 'string' }, revisionKind: { type: 'enum' }, effectiveDate: { type: 'date' },
  parentRevisionId: { type: 'many2one', reference: 'acc_budget_revisions' },
  totalPlannedAmount: { type: 'decimal' },
  state: { type: 'enum' }, submittedByUserId: { type: 'many2one', reference: 'users' },
  approvedByUserId: { type: 'many2one', reference: 'users' },
  approvedAt: { type: 'datetime', readonly: true }, rationale: { type: 'text' },
}

export const allBudgetsViews = [
  ...auto('budget', 'Budget', budgetFields, 'state'),
  ...auto('budgetline', 'BudgetLine', budgetLineFields, 'direction'),
  ...auto('budgetrevision', 'BudgetRevision', budgetRevFields, 'state'),
]
export { allBudgetsViews as allViews }
