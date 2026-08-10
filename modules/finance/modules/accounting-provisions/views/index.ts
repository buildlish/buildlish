type FM = Record<string, any>
const MOD = 'accounting-provisions'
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

const tmplFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  provisionKind: { type: 'enum' }, standardsBasis: { type: 'enum' },
  calculationKind: { type: 'enum' }, baseAccountFilter: { type: 'json' },
  basePercent: { type: 'decimal' }, fixedAmount: { type: 'decimal' },
  discountRatePct: { type: 'decimal' }, cadence: { type: 'enum' }, triggerEvent: { type: 'string' },
  reversalKind: { type: 'enum' }, consumptionEvent: { type: 'string' },
  expenseAccountId: { type: 'many2one', reference: 'acc_accounts' },
  liabilityAccountId: { type: 'many2one', reference: 'acc_accounts' },
  journalId: { type: 'many2one', reference: 'acc_journals' },
  requiresApproval: { type: 'boolean' },
  approvalPolicyId: { type: 'many2one', reference: 'acc_approval_policies' },
  isActive: { type: 'boolean' }, effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' },
  nextRunDate: { type: 'date' },
}
const provFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  templateId: { type: 'many2one', reference: 'acc_provision_templates' },
  provisionKind: { type: 'enum' }, presentClassification: { type: 'enum' },
  likelihoodClassification: { type: 'enum' }, measurementBasis: { type: 'enum' },
  currencyCode: { type: 'string' },
  openingBalance: { type: 'decimal' }, additionsThisYear: { type: 'decimal' },
  utilisedThisYear: { type: 'decimal' }, releasedThisYear: { type: 'decimal' },
  unwindOfDiscountThisYear: { type: 'decimal' }, fxImpactThisYear: { type: 'decimal' },
  closingBalance: { type: 'decimal' },
  bestEstimateUndiscounted: { type: 'decimal' }, discountRatePct: { type: 'decimal' },
  presentValueAmount: { type: 'decimal' },
  recognisedAt: { type: 'date' }, expectedSettlementDate: { type: 'date' }, actualSettlementDate: { type: 'date' },
  contractRef: { type: 'string' }, legalCaseRef: { type: 'string' },
  relatedAssetId: { type: 'many2one', reference: 'acc_capital_assets' },
  relatedDebtId: { type: 'many2one', reference: 'acc_debt_instruments' },
  companyId: { type: 'many2one', reference: 'companies' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  projectId: { type: 'many2one', reference: 'projects' },
  state: { type: 'enum' },
  approvalRunId: { type: 'many2one', reference: 'acc_approval_runs' },
  discloseInNotes: { type: 'boolean' }, disclosureText: { type: 'text' },
}
const moveFields: FM = {
  provisionId: { type: 'many2one', reference: 'acc_provisions' }, sequence: { type: 'integer' },
  runId: { type: 'many2one', reference: 'acc_provision_runs' },
  movementKind: { type: 'enum' }, direction: { type: 'enum' },
  movementDate: { type: 'date' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' }, amountCompany: { type: 'decimal' },
  fxRate: { type: 'decimal' }, causingEventModel: { type: 'string' },
  causingEventRecordId: { type: 'string' }, rationale: { type: 'text' },
  state: { type: 'enum' }, postedAt: { type: 'datetime', readonly: true },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
}
const runFields: FM = {
  code: { type: 'string' }, runKind: { type: 'enum' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  asOfDate: { type: 'date' }, companyId: { type: 'many2one', reference: 'companies' },
  state: { type: 'enum' }, startedAt: { type: 'datetime' }, completedAt: { type: 'datetime' },
  postedByUserId: { type: 'many2one', reference: 'users' },
  approvalRunId: { type: 'many2one', reference: 'acc_approval_runs' },
  provisionsTouched: { type: 'integer', readonly: true },
  movementsCreated: { type: 'integer', readonly: true },
  totalAdditionAmount: { type: 'decimal', readonly: true },
  totalUtilisationAmount: { type: 'decimal', readonly: true },
  totalReleaseAmount: { type: 'decimal', readonly: true },
  errorMessage: { type: 'string', readonly: true }, notes: { type: 'text' },
}

export const allProvisionsViews = [
  ...auto('provisiontemplate', 'ProvisionTemplate', tmplFields, 'provisionKind'),
  ...auto('provision', 'Provision', provFields, 'state'),
  ...auto('provisionmovement', 'ProvisionMovement', moveFields, 'state'),
  ...auto('provisionrun', 'ProvisionRun', runFields, 'state'),
]
export { allProvisionsViews as allViews }
