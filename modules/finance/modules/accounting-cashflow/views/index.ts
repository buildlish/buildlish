type FM = Record<string, any>
const MOD = 'accounting-cashflow'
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

const sigFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  signalKind: { type: 'enum' }, direction: { type: 'enum' },
  sourceModel: { type: 'string' }, sourceField: { type: 'string' },
  filterPredicate: { type: 'json' }, projectionFormula: { type: 'json' },
  confidence: { type: 'decimal' }, isActive: { type: 'boolean' },
}
const fcFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  forecastKind: { type: 'enum' }, horizonStartDate: { type: 'date' }, horizonEndDate: { type: 'date' },
  bucketKind: { type: 'enum' }, baseScenarioId: { type: 'many2one', reference: 'acc_cashflow_scenarios' },
  companyId: { type: 'many2one', reference: 'companies' },
  currencyCode: { type: 'string' }, state: { type: 'enum' },
  lastComputedAt: { type: 'datetime', readonly: true },
  totalProjectedInflow: { type: 'decimal', readonly: true },
  totalProjectedOutflow: { type: 'decimal', readonly: true },
  endingBalanceProjection: { type: 'decimal', readonly: true },
  runwayMonths: { type: 'decimal', readonly: true },
}
const projFields: FM = {
  forecastId: { type: 'many2one', reference: 'acc_cashflow_forecasts' },
  bucketStartDate: { type: 'date' }, bucketEndDate: { type: 'date' },
  signalId: { type: 'many2one', reference: 'acc_cashflow_signals' },
  direction: { type: 'enum' }, projectedAmount: { type: 'decimal' },
  confidenceBandLow: { type: 'decimal' }, confidenceBandHigh: { type: 'decimal' },
  currencyCode: { type: 'string' }, notes: { type: 'string' },
}
const scenFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  scenarioKind: { type: 'enum' }, assumptions: { type: 'json' },
  parentScenarioId: { type: 'many2one', reference: 'acc_cashflow_scenarios' },
  isBaseline: { type: 'boolean' }, isActive: { type: 'boolean' },
}

export const allCashflowViews = [
  ...auto('cashflowsignal', 'CashflowSignal', sigFields, 'signalKind'),
  ...auto('cashflowforecast', 'CashflowForecast', fcFields, 'state'),
  ...auto('cashflowprojection', 'CashflowProjection', projFields, 'direction'),
  ...auto('cashflowscenario', 'CashflowScenario', scenFields, 'scenarioKind'),
]
export { allCashflowViews as allViews }
