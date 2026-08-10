type FM = Record<string, any>
const MOD = 'accounting-revenue'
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

const contractFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  customerId: { type: 'many2one', reference: 'contacts' }, companyId: { type: 'many2one', reference: 'companies' },
  contractKind: { type: 'enum' }, signedAt: { type: 'date' }, effectiveDate: { type: 'date' },
  expirationDate: { type: 'date' }, autoRenew: { type: 'boolean' }, renewalTermMonths: { type: 'integer' },
  currencyCode: { type: 'string' }, transactionPrice: { type: 'decimal' },
  variableConsideration: { type: 'decimal' }, constraintAmount: { type: 'decimal' },
  estimatedTotalConsideration: { type: 'decimal' }, financingComponent: { type: 'decimal' },
  recognizedToDate: { type: 'decimal', readonly: true }, deferredBalance: { type: 'decimal', readonly: true },
  unbilledBalance: { type: 'decimal', readonly: true },
  revenueAccountId: { type: 'many2one', reference: 'acc_accounts' },
  deferredRevenueAccountId: { type: 'many2one', reference: 'acc_accounts' },
  state: { type: 'enum' }, terminatedAt: { type: 'datetime' }, terminationReason: { type: 'string' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  parentContractId: { type: 'many2one', reference: 'acc_revenue_contracts' },
  accountOwnerUserId: { type: 'many2one', reference: 'users' },
}
const poFields: FM = {
  contractId: { type: 'many2one', reference: 'acc_revenue_contracts' }, sequence: { type: 'integer' },
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  productTemplateId: { type: 'many2one', reference: 'ops_product_templates' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  obligationKind: { type: 'enum' }, recognitionPattern: { type: 'enum' },
  quantity: { type: 'decimal' }, contractedAmount: { type: 'decimal' }, allocatedAmount: { type: 'decimal', readonly: true },
  serviceStartDate: { type: 'date' }, serviceEndDate: { type: 'date' }, durationMonths: { type: 'integer' },
  recognizedAmount: { type: 'decimal', readonly: true }, deferredAmount: { type: 'decimal', readonly: true },
  state: { type: 'enum' }, completedAt: { type: 'datetime', readonly: true },
  revenueAccountId: { type: 'many2one', reference: 'acc_accounts' },
  salespersonId: { type: 'many2one', reference: 'users' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
}
const allocFields: FM = {
  contractId: { type: 'many2one', reference: 'acc_revenue_contracts' },
  obligationId: { type: 'many2one', reference: 'acc_performance_obligations' },
  sequence: { type: 'integer' }, allocationKind: { type: 'enum' }, effectiveDate: { type: 'date' },
  transactionPriceTotal: { type: 'decimal' }, sumOfSsp: { type: 'decimal' }, obligationSsp: { type: 'decimal' },
  discountAllocationKind: { type: 'enum' },
  allocatedAmount: { type: 'decimal' }, discountPortion: { type: 'decimal' },
  supersedesAllocationId: { type: 'many2one', reference: 'acc_revenue_allocations' },
  isActive: { type: 'boolean' }, rationale: { type: 'text' },
}
const schedFields: FM = {
  obligationId: { type: 'many2one', reference: 'acc_performance_obligations' },
  contractId: { type: 'many2one', reference: 'acc_revenue_contracts' },
  sequence: { type: 'integer' }, name: { type: 'string' }, scheduleKind: { type: 'enum' },
  startDate: { type: 'date' }, endDate: { type: 'date' }, totalPeriods: { type: 'integer' },
  amountToRecognize: { type: 'decimal' },
  state: { type: 'enum' }, stepsGenerated: { type: 'integer', readonly: true }, stepsPosted: { type: 'integer', readonly: true },
  amountRecognized: { type: 'decimal', readonly: true }, amountRemaining: { type: 'decimal', readonly: true },
}
const stepFields: FM = {
  scheduleId: { type: 'many2one', reference: 'acc_recognition_schedules' },
  obligationId: { type: 'many2one', reference: 'acc_performance_obligations' },
  contractId: { type: 'many2one', reference: 'acc_revenue_contracts' },
  sequence: { type: 'integer' }, stepKind: { type: 'enum' }, scheduledDate: { type: 'date' },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' },
  cumulativeRecognized: { type: 'decimal' }, remainingDeferred: { type: 'decimal' },
  state: { type: 'enum' }, postedAt: { type: 'datetime', readonly: true },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
}

export const allRevenueViews = [
  ...auto('revenuecontract', 'RevenueContract', contractFields, 'state'),
  ...auto('performanceobligation', 'PerformanceObligation', poFields, 'state'),
  ...auto('revenueallocation', 'RevenueAllocation', allocFields, 'allocationKind'),
  ...auto('recognitionschedule', 'RecognitionSchedule', schedFields, 'state'),
  ...auto('recognitionstep', 'RecognitionStep', stepFields, 'state'),
]
export { allRevenueViews as allViews }
