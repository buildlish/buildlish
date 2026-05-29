type FM = Record<string, any>
const MOD = 'accounting-treasury'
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

const cashPosFields: FM = {
  snapshotAt: { type: 'datetime' }, asOfDate: { type: 'date' }, snapshotKind: { type: 'enum' },
  bankAccountId: { type: 'many2one', reference: 'bank_accounts' }, accountTier: { type: 'enum' },
  currencyCode: { type: 'string' }, companyCurrencyCode: { type: 'string' },
  fxRateToCompanyCurrency: { type: 'decimal' },
  ledgerBalance: { type: 'decimal' }, availableBalance: { type: 'decimal' },
  pendingDebits: { type: 'decimal' }, pendingCredits: { type: 'decimal' },
  usableLiquidity: { type: 'decimal' }, sourceKind: { type: 'enum' },
  lastConfirmedFromBankAt: { type: 'datetime', readonly: true },
  confidenceScore: { type: 'decimal', readonly: true }, stalenessMinutes: { type: 'integer', readonly: true },
}
const liquidityFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, forecastKind: { type: 'enum' },
  asOfDate: { type: 'date' }, horizonStartDate: { type: 'date' }, horizonEndDate: { type: 'date' },
  bucketKind: { type: 'enum' }, scenarioKind: { type: 'enum' },
  baseScenarioForecastId: { type: 'many2one', reference: 'acc_liquidity_forecasts' },
  companyId: { type: 'many2one', reference: 'companies' },
  reportingCurrencyCode: { type: 'string' },
  minProjectedBalance: { type: 'decimal', readonly: true },
  minProjectedBalanceDate: { type: 'date', readonly: true },
  expectedRunwayDays: { type: 'integer', readonly: true },
  state: { type: 'enum' }, lastComputedAt: { type: 'datetime', readonly: true },
  nextScheduledRunAt: { type: 'datetime' },
}
const hedgeFields: FM = {
  code: { type: 'string' }, counterpartyId: { type: 'many2one', reference: 'contacts' },
  externalTradeId: { type: 'string' }, instrumentKind: { type: 'enum' },
  tradeDate: { type: 'date' }, valueDate: { type: 'date' }, maturityDate: { type: 'date' },
  settlementKind: { type: 'enum' },
  buyCurrencyCode: { type: 'string' }, buyNotional: { type: 'decimal' },
  sellCurrencyCode: { type: 'string' }, sellNotional: { type: 'decimal' },
  contractRate: { type: 'decimal' }, forwardPoints: { type: 'decimal' },
  strikeRate: { type: 'decimal' }, premiumPaid: { type: 'decimal' }, isExercised: { type: 'boolean' },
  hedgeDesignation: { type: 'enum' }, effectivenessTestMethod: { type: 'enum' },
  lastMtmValue: { type: 'decimal', readonly: true }, cumulativeGainLoss: { type: 'decimal', readonly: true },
  state: { type: 'enum' },
}
const legFields: FM = {
  hedgeId: { type: 'many2one', reference: 'acc_fx_hedges' }, sequence: { type: 'integer' },
  legKind: { type: 'enum' }, valueDate: { type: 'date' },
  payCurrencyCode: { type: 'string' }, payAmount: { type: 'decimal' },
  receiveCurrencyCode: { type: 'string' }, receiveAmount: { type: 'decimal' },
  legRate: { type: 'decimal' }, state: { type: 'enum' }, settledAt: { type: 'datetime' },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
}
const poolFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  poolKind: { type: 'enum' },
  headerBankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  currencyCode: { type: 'string' }, isCrossBorder: { type: 'boolean' },
  targetHeaderBalance: { type: 'decimal' }, targetHeaderBuffer: { type: 'decimal' },
  interestAttributionMethod: { type: 'enum' }, armsLengthRatePct: { type: 'decimal' },
  state: { type: 'enum' }, activeSince: { type: 'date' }, closedAt: { type: 'date' },
}
const sweepFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  poolId: { type: 'many2one', reference: 'acc_cash_pools' },
  sourceBankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  destinationBankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  sweepKind: { type: 'enum' }, thresholdAmount: { type: 'decimal' }, targetAmount: { type: 'decimal' },
  fixedAmount: { type: 'decimal' }, pctOfBalance: { type: 'decimal' }, minimumSweep: { type: 'decimal' },
  currencyCode: { type: 'string' }, cadence: { type: 'enum' }, cronExpression: { type: 'string' },
  triggerEvent: { type: 'string' }, requiresApproval: { type: 'boolean' },
  isActive: { type: 'boolean' }, lastRunAt: { type: 'datetime', readonly: true }, nextRunAt: { type: 'datetime' },
  timesRun: { type: 'integer', readonly: true }, totalSweptAmount: { type: 'decimal', readonly: true },
}
const exposureFields: FM = {
  counterpartyKind: { type: 'enum' }, partnerId: { type: 'many2one', reference: 'contacts' },
  bankInstitutionId: { type: 'many2one', reference: 'acc_bank_institutions' },
  bankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  asOfDate: { type: 'date' }, snapshotKind: { type: 'enum' },
  reportingCurrencyCode: { type: 'string' },
  grossExposureAmount: { type: 'decimal' }, nettingApplied: { type: 'decimal' },
  collateralAmount: { type: 'decimal' }, netExposureAmount: { type: 'decimal' },
  exposureLimit: { type: 'decimal' }, headroomAmount: { type: 'decimal' }, headroomPct: { type: 'decimal' },
  limitState: { type: 'enum' }, ratingAgency: { type: 'string' }, creditRating: { type: 'string' },
}

export const allTreasuryViews = [
  ...auto('cashposition', 'CashPosition', cashPosFields, 'accountTier'),
  ...auto('liquidityforecast', 'LiquidityForecast', liquidityFields, 'state'),
  ...auto('fxhedge', 'FxHedge', hedgeFields, 'state'),
  ...auto('fxhedgeleg', 'FxHedgeLeg', legFields, 'state'),
  ...auto('cashpool', 'CashPool', poolFields, 'state'),
  ...auto('cashsweeprule', 'CashSweepRule', sweepFields),
  ...auto('counterpartyexposure', 'CounterpartyExposure', exposureFields, 'limitState'),
]
export { allTreasuryViews as allViews }
