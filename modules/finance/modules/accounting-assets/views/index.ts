type FM = Record<string, any>
const MOD = 'accounting-assets'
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

const capAssetFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  assetKind: { type: 'enum' }, categoryCode: { type: 'string' },
  parentId: { type: 'many2one', reference: 'acc_capital_assets' }, isComponent: { type: 'boolean' },
  currencyCode: { type: 'string' }, purchaseCost: { type: 'decimal' }, capitalizedCost: { type: 'decimal' },
  residualValue: { type: 'decimal' }, depreciableBase: { type: 'decimal' },
  accumulatedDepreciation: { type: 'decimal', readonly: true }, netBookValue: { type: 'decimal', readonly: true },
  impairmentAmount: { type: 'decimal' },
  acquisitionDate: { type: 'date' }, inServiceDate: { type: 'date' },
  plannedRetirementDate: { type: 'date' }, disposalDate: { type: 'date' },
  assetAccountId: { type: 'many2one', reference: 'acc_accounts' },
  depreciationExpenseAccountId: { type: 'many2one', reference: 'acc_accounts' },
  accumulatedDepreciationAccountId: { type: 'many2one', reference: 'acc_accounts' },
  vendorId: { type: 'many2one', reference: 'contacts' },
  sourceInvoiceId: { type: 'many2one', reference: 'acc_invoices' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  projectId: { type: 'many2one', reference: 'projects' },
  custodianUserId: { type: 'many2one', reference: 'users' },
  locationLabel: { type: 'string' }, serialNumber: { type: 'string' }, tagNumber: { type: 'string' },
  state: { type: 'enum' },
}
const depPlanFields: FM = {
  assetId: { type: 'many2one', reference: 'acc_capital_assets' }, name: { type: 'string' }, sequence: { type: 'integer' },
  planScope: { type: 'enum' }, methodCode: { type: 'enum' },
  frequency: { type: 'enum' }, totalPeriods: { type: 'integer' }, usefulLifeMonths: { type: 'integer' },
  decliningRatePct: { type: 'decimal' }, prorateFirstPeriod: { type: 'boolean' }, convention: { type: 'enum' },
  startDate: { type: 'date' }, endDate: { type: 'date' },
  state: { type: 'enum' },
  supersededByPlanId: { type: 'many2one', reference: 'acc_depreciation_plans' },
  supersessionReason: { type: 'string' },
  stepsGenerated: { type: 'integer', readonly: true }, stepsPosted: { type: 'integer', readonly: true },
  totalDepreciationToDate: { type: 'decimal', readonly: true },
}
const depStepFields: FM = {
  planId: { type: 'many2one', reference: 'acc_depreciation_plans' },
  assetId: { type: 'many2one', reference: 'acc_capital_assets' },
  sequence: { type: 'integer' }, stepKind: { type: 'enum' }, scheduledDate: { type: 'date' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  currencyCode: { type: 'string' },
  openingNetBookValue: { type: 'decimal' }, depreciationAmount: { type: 'decimal' },
  closingNetBookValue: { type: 'decimal' },
  state: { type: 'enum' }, postedAt: { type: 'datetime', readonly: true },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
}
const assetEventFields: FM = {
  assetId: { type: 'many2one', reference: 'acc_capital_assets' }, eventKind: { type: 'enum' },
  eventDate: { type: 'date' }, occurredAt: { type: 'datetime' },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' },
  proceedsAmount: { type: 'decimal' }, gainLossAmount: { type: 'decimal' },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  counterpartyId: { type: 'many2one', reference: 'contacts' },
  newCustodianUserId: { type: 'many2one', reference: 'users' },
  newDepartmentId: { type: 'many2one', reference: 'hr_departments' },
  initiatedByUserId: { type: 'many2one', reference: 'users' },
  approvedByUserId: { type: 'many2one', reference: 'users' },
  reason: { type: 'string' }, notes: { type: 'text' },
}

export const allAssetsViews = [
  ...auto('capitalasset', 'CapitalAsset', capAssetFields, 'state'),
  ...auto('depreciationplan', 'DepreciationPlan', depPlanFields, 'state'),
  ...auto('depreciationstep', 'DepreciationStep', depStepFields, 'state'),
  ...auto('assetevent', 'AssetEvent', assetEventFields, 'eventKind'),
]
export { allAssetsViews as allViews }
