type FM = Record<string, any>
const MOD = 'accounting-debt'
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

const instrFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  lenderId: { type: 'many2one', reference: 'contacts' },
  arrangerId: { type: 'many2one', reference: 'contacts' }, facilityAgent: { type: 'string' },
  instrumentKind: { type: 'enum' }, seniority: { type: 'enum' }, securityKind: { type: 'string' },
  currencyCode: { type: 'string' }, facilityAmount: { type: 'decimal' }, drawnAmount: { type: 'decimal' },
  availableUndrawnAmount: { type: 'decimal', readonly: true },
  currentPrincipalOutstanding: { type: 'decimal', readonly: true },
  accruedInterestPayable: { type: 'decimal', readonly: true },
  signedDate: { type: 'date' }, firstDrawdownDate: { type: 'date' },
  maturityDate: { type: 'date' }, availabilityEndDate: { type: 'date' },
  interestStructure: { type: 'enum' }, fixedRatePct: { type: 'decimal' },
  floatingReferenceRate: { type: 'string' }, floatingSpreadBps: { type: 'integer' },
  rateResetCadence: { type: 'enum' }, nextRateResetDate: { type: 'date' },
  dayCountConvention: { type: 'enum' }, paymentCadence: { type: 'enum' }, paymentInArrears: { type: 'boolean' },
  upfrontFeeAmount: { type: 'decimal' }, commitmentFeePct: { type: 'decimal' },
  prepaymentAllowed: { type: 'boolean' }, prepaymentPenaltyKind: { type: 'enum' },
  state: { type: 'enum' },
  refinancedByInstrumentId: { type: 'many2one', reference: 'acc_debt_instruments' },
  companyId: { type: 'many2one', reference: 'companies' },
}
const schedFields: FM = {
  instrumentId: { type: 'many2one', reference: 'acc_debt_instruments' },
  modificationId: { type: 'many2one', reference: 'acc_debt_modifications' },
  sequence: { type: 'integer' }, periodStartDate: { type: 'date' }, periodEndDate: { type: 'date' },
  dueDate: { type: 'date' },
  openingPrincipal: { type: 'decimal' }, interestRatePct: { type: 'decimal' },
  daysInPeriod: { type: 'integer' }, interestAccrued: { type: 'decimal' },
  principalPayment: { type: 'decimal' }, interestPayment: { type: 'decimal' }, feePayment: { type: 'decimal' },
  totalPayment: { type: 'decimal' }, closingPrincipal: { type: 'decimal' },
  currencyCode: { type: 'string' }, state: { type: 'enum' },
  paidAmount: { type: 'decimal', readonly: true }, paidAt: { type: 'datetime', readonly: true },
}
const payFields: FM = {
  code: { type: 'string' }, instrumentId: { type: 'many2one', reference: 'acc_debt_instruments' },
  scheduleId: { type: 'many2one', reference: 'acc_debt_schedules' },
  paymentKind: { type: 'enum' }, valueDate: { type: 'date' },
  currencyCode: { type: 'string' }, principalAmount: { type: 'decimal' },
  interestAmount: { type: 'decimal' }, feeAmount: { type: 'decimal' }, totalAmount: { type: 'decimal' },
  fxRate: { type: 'decimal' }, totalAmountCompany: { type: 'decimal' },
  state: { type: 'enum' }, settledAt: { type: 'datetime', readonly: true },
}
const covFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  instrumentId: { type: 'many2one', reference: 'acc_debt_instruments' },
  covenantKind: { type: 'enum' }, formula: { type: 'json' }, expectedUnit: { type: 'string' },
  operator: { type: 'enum' }, thresholdValue: { type: 'decimal' },
  secondaryThresholdValue: { type: 'decimal' }, headroomWarningPct: { type: 'decimal' },
  testCadence: { type: 'enum' }, nextTestDate: { type: 'date' },
  cureRightDays: { type: 'integer' }, breachConsequence: { type: 'string' },
  isActive: { type: 'boolean' }, currentStatus: { type: 'enum' },
  lastTestedAt: { type: 'datetime', readonly: true },
  lastResultValue: { type: 'decimal', readonly: true },
}
const testFields: FM = {
  covenantId: { type: 'many2one', reference: 'acc_debt_covenants' }, testDate: { type: 'date' },
  triggeredBy: { type: 'enum' }, computedValue: { type: 'decimal' },
  thresholdValueAtTest: { type: 'decimal' },
  headroomAbsolute: { type: 'decimal' }, headroomPct: { type: 'decimal' },
  outcome: { type: 'enum' }, breachClassification: { type: 'enum' },
  cureStatus: { type: 'enum' }, cureDeadline: { type: 'date' }, waivedAt: { type: 'datetime' },
  submittedToLenderAt: { type: 'datetime' }, notes: { type: 'text' },
}
const modFields: FM = {
  code: { type: 'string' }, instrumentId: { type: 'many2one', reference: 'acc_debt_instruments' },
  modificationKind: { type: 'enum' }, effectiveDate: { type: 'date' },
  newPrincipal: { type: 'decimal' }, newRatePct: { type: 'decimal' }, newMaturityDate: { type: 'date' },
  newPaymentCadence: { type: 'enum' }, state: { type: 'enum' },
  approvedByUserId: { type: 'many2one', reference: 'users' },
  approvedAt: { type: 'datetime', readonly: true },
  rationale: { type: 'text' },
}

export const allDebtViews = [
  ...auto('debtinstrument', 'DebtInstrument', instrFields, 'state'),
  ...auto('debtschedule', 'DebtSchedule', schedFields, 'state'),
  ...auto('debtpayment', 'DebtPayment', payFields, 'state'),
  ...auto('debtcovenant', 'DebtCovenant', covFields, 'currentStatus'),
  ...auto('debtcovenanttest', 'DebtCovenantTest', testFields, 'outcome'),
  ...auto('debtmodification', 'DebtModification', modFields, 'state'),
]
export { allDebtViews as allViews }
