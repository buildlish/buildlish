type FM = Record<string, any>
const MOD = 'accounting-stats'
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

const acctFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  accountKind: { type: 'enum' }, valueType: { type: 'enum' },
  unitOfMeasure: { type: 'string' }, decimalsAllowed: { type: 'integer' },
  aggregationKind: { type: 'enum' }, timeBehavior: { type: 'enum' },
  sourceModel: { type: 'string' }, sourceField: { type: 'string' }, autoIngestKind: { type: 'enum' },
  computeFormula: { type: 'json' },
  parentAccountId: { type: 'many2one', reference: 'acc_statistical_accounts' },
  allowedDimensions: { type: 'tags' },
  isKpi: { type: 'boolean' }, targetValue: { type: 'decimal' },
  targetCadence: { type: 'enum' }, higherIsBetter: { type: 'boolean' },
  isActive: { type: 'boolean' }, sequence: { type: 'integer' },
  icon: { type: 'string' }, color: { type: 'color' },
}
const entryFields: FM = {
  accountId: { type: 'many2one', reference: 'acc_statistical_accounts' },
  accountCode: { type: 'string', readonly: true }, asOfDate: { type: 'date' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  companyId: { type: 'many2one', reference: 'companies' },
  valueDecimal: { type: 'decimal' }, valueInteger: { type: 'integer' },
  valueCurrencyCode: { type: 'string' }, direction: { type: 'enum' },
  partnerId: { type: 'many2one', reference: 'contacts' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  projectId: { type: 'many2one', reference: 'projects' },
  productVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  campaignId: { type: 'many2one', reference: 'marketing_campaigns' },
  sourceKind: { type: 'enum' }, sourceModel: { type: 'string' },
  recordedByUserId: { type: 'many2one', reference: 'users' },
  isAdjustment: { type: 'boolean' }, notes: { type: 'string' },
}
const seriesFields: FM = {
  accountId: { type: 'many2one', reference: 'acc_statistical_accounts' },
  bucketKind: { type: 'enum' }, bucketStartDate: { type: 'date' }, bucketEndDate: { type: 'date' },
  sliceDimension: { type: 'string' }, sliceValueId: { type: 'string' },
  value: { type: 'decimal' }, valueOpening: { type: 'decimal' }, valueClosing: { type: 'decimal' },
  valueMin: { type: 'decimal' }, valueMax: { type: 'decimal' }, valueAvg: { type: 'decimal' },
  sampleCount: { type: 'integer' },
  targetValue: { type: 'decimal' }, variance: { type: 'decimal' }, variancePct: { type: 'decimal' },
  priorPeriodValue: { type: 'decimal' }, priorYearValue: { type: 'decimal' }, yoyGrowthPct: { type: 'decimal' },
  lastRecomputedAt: { type: 'datetime', readonly: true }, isStale: { type: 'boolean' },
}

export const allStatsViews = [
  ...auto('statisticalaccount', 'StatisticalAccount', acctFields, 'accountKind'),
  ...auto('statisticalentry', 'StatisticalEntry', entryFields, 'direction'),
  ...auto('statisticalseries', 'StatisticalSeries', seriesFields, 'bucketKind'),
]
export { allStatsViews as allViews }
