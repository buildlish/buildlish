type FM = Record<string, any>
const MOD = 'accounting-consolidation'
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

const groupFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  presentationCurrencyCode: { type: 'string' },
  parentGroupId: { type: 'many2one', reference: 'acc_consolidation_groups' },
  standardsBasis: { type: 'enum' }, translationMethod: { type: 'enum' },
  cadence: { type: 'enum' }, isActive: { type: 'boolean' },
}
const mapFields: FM = {
  groupId: { type: 'many2one', reference: 'acc_consolidation_groups' },
  memberCompanyId: { type: 'many2one', reference: 'companies' },
  method: { type: 'enum' }, ownershipPct: { type: 'decimal' }, minorityInterestPct: { type: 'decimal' },
  functionalCurrencyCode: { type: 'string' }, accountMappingMode: { type: 'enum' },
  effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' }, isActive: { type: 'boolean' },
}
const txnFields: FM = {
  code: { type: 'string' }, transactionKind: { type: 'enum' },
  sellerCompanyId: { type: 'many2one', reference: 'companies' },
  buyerCompanyId: { type: 'many2one', reference: 'companies' },
  sellerInvoiceId: { type: 'many2one', reference: 'acc_invoices' },
  buyerBillId: { type: 'many2one', reference: 'acc_invoices' },
  transactionDate: { type: 'date' },
  sellerCurrencyCode: { type: 'string' }, sellerAmount: { type: 'decimal' },
  buyerCurrencyCode: { type: 'string' }, buyerAmount: { type: 'decimal' },
  groupCurrencyCode: { type: 'string' }, groupAmount: { type: 'decimal' },
  matchState: { type: 'enum' }, imbalanceAmount: { type: 'decimal' }, imbalanceReason: { type: 'string' },
  eliminationId: { type: 'many2one', reference: 'acc_intercompany_eliminations' },
  isMarginInInventory: { type: 'boolean' }, unrealizedMarginAmount: { type: 'decimal' },
  description: { type: 'string' },
}
const elimFields: FM = {
  code: { type: 'string' }, runId: { type: 'many2one', reference: 'acc_consolidation_runs' },
  eliminationKind: { type: 'enum' },
  groupCurrencyCode: { type: 'string' }, eliminationAmount: { type: 'decimal' },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  state: { type: 'enum' }, postedAt: { type: 'datetime', readonly: true }, rationale: { type: 'text' },
}
const runFields: FM = {
  code: { type: 'string' }, groupId: { type: 'many2one', reference: 'acc_consolidation_groups' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  periodStartDate: { type: 'date' }, periodEndDate: { type: 'date' }, runKind: { type: 'enum' },
  state: { type: 'enum' }, startedAt: { type: 'datetime' }, completedAt: { type: 'datetime' },
  finalizedAt: { type: 'datetime' }, finalizedByUserId: { type: 'many2one', reference: 'users' },
  presentationCurrencyCode: { type: 'string' },
  totalGroupRevenue: { type: 'decimal', readonly: true }, totalGroupExpenses: { type: 'decimal', readonly: true },
  totalGroupNetIncome: { type: 'decimal', readonly: true }, totalGroupAssets: { type: 'decimal', readonly: true },
  totalGroupLiabilities: { type: 'decimal', readonly: true }, totalGroupEquity: { type: 'decimal', readonly: true },
  minorityInterestAmount: { type: 'decimal', readonly: true },
  cumulativeTranslationAdjustment: { type: 'decimal', readonly: true },
  eliminationsCreated: { type: 'integer', readonly: true },
  intercompanyTxnsMatched: { type: 'integer', readonly: true },
  intercompanyTxnsImbalanced: { type: 'integer', readonly: true },
  exceptionsOpen: { type: 'integer', readonly: true },
}
const fxFields: FM = {
  groupId: { type: 'many2one', reference: 'acc_consolidation_groups' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  periodStartDate: { type: 'date' }, periodEndDate: { type: 'date' },
  fromCurrencyCode: { type: 'string' }, toCurrencyCode: { type: 'string' },
  averageRate: { type: 'decimal' }, closingRate: { type: 'decimal' }, openingRate: { type: 'decimal' },
  rateSource: { type: 'enum' }, isLocked: { type: 'boolean' },
}

export const allConsolidationViews = [
  ...auto('consolidationgroup', 'ConsolidationGroup', groupFields),
  ...auto('consolidationmap', 'ConsolidationMap', mapFields, 'method'),
  ...auto('intercompanytransaction', 'IntercompanyTransaction', txnFields, 'matchState'),
  ...auto('intercompanyelimination', 'IntercompanyElimination', elimFields, 'state'),
  ...auto('consolidationrun', 'ConsolidationRun', runFields, 'state'),
  ...auto('fxtranslationrate', 'FxTranslationRate', fxFields),
]
export { allConsolidationViews as allViews }
