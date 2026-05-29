/**
 * hrms.loans views — products, applications (approval pipeline kanban),
 * agreements, amortisation schedules, repayments, and salary advances.
 */
type FieldMap = Record<string, any>
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const buildHeader = (smartButtons?: SmartButton[], actions?: string[]) => {
  if (!smartButtons && !actions) return undefined
  const h: any = {}
  if (smartButtons) h.smartButtons = smartButtons
  if (actions) h.actions = actions
  return h
}

const auto = (
  id: string, model: string, cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.loans', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.loans', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.loans', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const productFields: FieldMap = {
  code:                         { type: 'string',  string: 'Code' },
  name:                         { type: 'string',  string: 'Name' },
  productType:                  { type: 'enum',    string: 'Type' },
  minAmount:                    { type: 'decimal', string: 'Min' },
  maxAmount:                    { type: 'decimal', string: 'Max' },
  maxAsMonthlySalaryMultiple:   { type: 'decimal', string: '× monthly salary' },
  interestType:                 { type: 'enum',    string: 'Interest type' },
  interestRate:                 { type: 'decimal', string: 'Rate %' },
  interestRateBenchmark:        { type: 'string',  string: 'Benchmark' },
  repaymentMode:                { type: 'enum',    string: 'Repayment' },
  repaymentFrequency:           { type: 'enum',    string: 'Frequency' },
  minTenureMonths:              { type: 'integer', string: 'Min tenure' },
  maxTenureMonths:              { type: 'integer', string: 'Max tenure' },
  maxDeductionPercentOfSalary:  { type: 'decimal', string: 'Max % of salary' },
  minServiceMonths:             { type: 'integer', string: 'Min service' },
  eligibilityRule:              { type: 'text',    string: 'Eligibility' },
  requiresGuarantor:            { type: 'boolean', string: 'Guarantor?' },
  requiresCollateral:           { type: 'boolean', string: 'Collateral?' },
  glReceivableAccountCode:      { type: 'string',  string: 'GL receivable' },
  glInterestIncomeAccountCode:  { type: 'string',  string: 'GL interest' },
  glWriteOffAccountCode:        { type: 'string',  string: 'GL write-off' },
  autoApproveBelowAmount:       { type: 'decimal', string: 'Auto-approve <' },
  earlySettlementFeePercent:    { type: 'decimal', string: 'Early settlement %' },
  processingFee:                { type: 'decimal', string: 'Processing fee' },
  insuranceRequired:            { type: 'boolean', string: 'Insurance?' },
  isActive:                     { type: 'boolean', string: 'Active' },
  description:                  { type: 'text',    string: 'Description' },
}

const appFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  employeeId:            { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  productId:             { type: 'many2one', string: 'Product',      reference: 'hr_loan_products' },
  departmentId:          { type: 'many2one', string: 'Department',   reference: 'hr_departments' },
  managerId:             { type: 'many2one', string: 'Manager',      reference: 'hr_employees' },
  requestedAmount:       { type: 'decimal',  string: 'Requested' },
  approvedAmount:        { type: 'decimal',  string: 'Approved' },
  purpose:               { type: 'text',     string: 'Purpose' },
  purposeCategory:       { type: 'string',   string: 'Category' },
  requestedTenureMonths: { type: 'integer',  string: 'Tenure (req)' },
  approvedTenureMonths:  { type: 'integer',  string: 'Tenure (appr)' },
  proposedStartDate:     { type: 'date',     string: 'Proposed start' },
  interestRate:          { type: 'decimal',  string: 'Rate %' },
  interestType:          { type: 'enum',     string: 'Interest type' },
  monthlySalary:         { type: 'decimal',  string: 'Monthly salary' },
  existingDeductions:    { type: 'decimal',  string: 'Existing deductions' },
  proposedInstalment:    { type: 'decimal',  string: 'Proposed EMI' },
  netTakeHome:           { type: 'decimal',  string: 'Net take-home' },
  debtBurdenRatio:       { type: 'decimal',  string: 'Debt burden %' },
  affordabilityScore:    { type: 'decimal',  string: 'Affordability' },
  guarantor1EmployeeId:  { type: 'many2one', string: 'Guarantor 1',  reference: 'hr_employees' },
  guarantor2EmployeeId:  { type: 'many2one', string: 'Guarantor 2',  reference: 'hr_employees' },
  collateralDescription: { type: 'text',     string: 'Collateral' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:            { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  managerApprovedAt:     { type: 'datetime', string: 'Mgr approved', readonly: true },
  hrApprovedAt:          { type: 'datetime', string: 'HR approved',  readonly: true },
  financeApprovedAt:     { type: 'datetime', string: 'Finance approved', readonly: true },
  ceoApprovedAt:         { type: 'datetime', string: 'CEO approved', readonly: true },
  approvalNotes:         { type: 'text',     string: 'Approval notes' },
  rejectionReason:       { type: 'text',     string: 'Rejection reason' },
  agreementId:           { type: 'many2one', string: 'Agreement',    reference: 'hr_loan_agreements' },
  state:                 { type: 'enum',     string: 'Status' },
  privateNotes:          { type: 'text',     string: 'Private notes' },
}

const agreementFields: FieldMap = {
  code:                   { type: 'string',   string: 'Code' },
  applicationId:          { type: 'many2one', string: 'Application',  reference: 'hr_loan_applications' },
  employeeId:             { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  productId:              { type: 'many2one', string: 'Product',      reference: 'hr_loan_products' },
  principalAmount:        { type: 'decimal',  string: 'Principal' },
  interestRate:           { type: 'decimal',  string: 'Rate %' },
  interestType:           { type: 'enum',     string: 'Interest type' },
  processingFee:          { type: 'decimal',  string: 'Processing fee' },
  insurancePremium:       { type: 'decimal',  string: 'Insurance' },
  tenureMonths:           { type: 'integer',  string: 'Tenure' },
  instalmentAmount:       { type: 'decimal',  string: 'Instalment' },
  repaymentFrequency:     { type: 'enum',     string: 'Frequency' },
  repaymentMode:          { type: 'enum',     string: 'Repayment mode' },
  startDate:              { type: 'date',     string: 'Start' },
  firstInstalmentDate:    { type: 'date',     string: 'First instalment' },
  expectedEndDate:        { type: 'date',     string: 'Expected end' },
  actualEndDate:          { type: 'date',     string: 'Actual end' },
  disbursementDate:       { type: 'date',     string: 'Disbursed' },
  disbursementMethod:     { type: 'enum',     string: 'Disburse method' },
  disbursementAmount:     { type: 'decimal',  string: 'Disbursed amt' },
  disbursedTo:            { type: 'string',   string: 'Disbursed to' },
  disbursementReference:  { type: 'string',   string: 'Reference' },
  totalInterestAccrued:   { type: 'decimal',  string: 'Interest accrued', readonly: true },
  totalPaid:              { type: 'decimal',  string: 'Total paid',   readonly: true },
  principalPaid:          { type: 'decimal',  string: 'Principal paid', readonly: true },
  interestPaid:           { type: 'decimal',  string: 'Interest paid', readonly: true },
  outstandingBalance:     { type: 'decimal',  string: 'Outstanding',  readonly: true },
  arrearsAmount:          { type: 'decimal',  string: 'Arrears',      readonly: true },
  missedInstalments:      { type: 'integer',  string: 'Missed',       readonly: true },
  currencyCode:           { type: 'string',   string: 'Currency' },
  currencyId:             { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  guarantor1EmployeeId:   { type: 'many2one', string: 'Guarantor 1',  reference: 'hr_employees' },
  guarantor2EmployeeId:   { type: 'many2one', string: 'Guarantor 2',  reference: 'hr_employees' },
  agreementUrl:           { type: 'string',   string: 'Agreement URL' },
  signedAt:               { type: 'datetime', string: 'Signed at',    readonly: true },
  signedByEmployeeId:     { type: 'many2one', string: 'Signed by',    reference: 'hr_employees' },
  earlySettlementDate:    { type: 'date',     string: 'Early settled' },
  earlySettlementFee:     { type: 'decimal',  string: 'Early fee' },
  writeOffAmount:         { type: 'decimal',  string: 'Write-off amt' },
  writeOffReason:         { type: 'string',   string: 'Write-off reason' },
  state:                  { type: 'enum',     string: 'Status' },
}

const scheduleFields: FieldMap = {
  agreementId:        { type: 'many2one', string: 'Agreement',  reference: 'hr_loan_agreements' },
  employeeId:         { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  instalmentNumber:   { type: 'integer',  string: '#' },
  dueDate:            { type: 'date',     string: 'Due' },
  periodStart:        { type: 'date',     string: 'Period start' },
  periodEnd:          { type: 'date',     string: 'Period end' },
  openingBalance:     { type: 'decimal',  string: 'Opening' },
  principalDue:       { type: 'decimal',  string: 'Principal due' },
  interestDue:        { type: 'decimal',  string: 'Interest due' },
  feeDue:             { type: 'decimal',  string: 'Fee due' },
  totalDue:           { type: 'decimal',  string: 'Total due' },
  closingBalance:     { type: 'decimal',  string: 'Closing' },
  principalPaid:      { type: 'decimal',  string: 'Principal paid' },
  interestPaid:       { type: 'decimal',  string: 'Interest paid' },
  feePaid:            { type: 'decimal',  string: 'Fee paid' },
  totalPaid:          { type: 'decimal',  string: 'Total paid' },
  payrollRunId:       { type: 'many2one', string: 'Payroll run', reference: 'hr_payroll_runs' },
  payslipId:          { type: 'many2one', string: 'Payslip',     reference: 'hr_payslips' },
  paidAt:             { type: 'datetime', string: 'Paid at',     readonly: true },
  state:              { type: 'enum',     string: 'Status' },
  notes:              { type: 'text',     string: 'Notes' },
}

const repayFields: FieldMap = {
  code:                { type: 'string',   string: 'Code' },
  agreementId:         { type: 'many2one', string: 'Agreement',   reference: 'hr_loan_agreements' },
  employeeId:          { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  scheduleId:          { type: 'many2one', string: 'Schedule',    reference: 'hr_loan_schedules' },
  paymentDate:         { type: 'date',     string: 'Date' },
  paymentMethod:       { type: 'enum',     string: 'Method' },
  paymentReference:    { type: 'string',   string: 'Reference' },
  amount:              { type: 'decimal',  string: 'Amount' },
  principalComponent:  { type: 'decimal',  string: 'Principal' },
  interestComponent:   { type: 'decimal',  string: 'Interest' },
  feeComponent:        { type: 'decimal',  string: 'Fee' },
  currencyCode:        { type: 'string',   string: 'Currency' },
  currencyId:          { type: 'many2one', string: 'Currency',    reference: 'currencies' },
  payrollRunId:        { type: 'many2one', string: 'Payroll run', reference: 'hr_payroll_runs' },
  payslipId:           { type: 'many2one', string: 'Payslip',     reference: 'hr_payslips' },
  receiptUrl:          { type: 'string',   string: 'Receipt URL' },
  isReversed:          { type: 'boolean',  string: 'Reversed' },
  reversalReason:      { type: 'string',   string: 'Reversal reason' },
  reversedAt:          { type: 'datetime', string: 'Reversed at', readonly: true },
  notes:               { type: 'text',     string: 'Notes' },
}

const advanceFields: FieldMap = {
  code:                 { type: 'string',   string: 'Code' },
  employeeId:           { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  managerId:            { type: 'many2one', string: 'Manager',      reference: 'hr_employees' },
  requestDate:          { type: 'date',     string: 'Requested' },
  requestedAmount:      { type: 'decimal',  string: 'Requested' },
  approvedAmount:       { type: 'decimal',  string: 'Approved' },
  reason:               { type: 'text',     string: 'Reason' },
  advanceType:          { type: 'enum',     string: 'Type' },
  recoveryStartMonth:   { type: 'date',     string: 'Recovery start' },
  recoveryInstalments:  { type: 'integer',  string: 'Instalments' },
  instalmentAmount:     { type: 'decimal',  string: 'Per instalment' },
  currencyCode:         { type: 'string',   string: 'Currency' },
  currencyId:           { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  approvedByEmployeeId: { type: 'many2one', string: 'Approved by',  reference: 'hr_employees' },
  approvedAt:           { type: 'datetime', string: 'Approved at',  readonly: true },
  rejectedReason:       { type: 'string',   string: 'Rejection reason' },
  paidAt:               { type: 'datetime', string: 'Paid at',      readonly: true },
  paymentMethod:        { type: 'enum',     string: 'Payment method' },
  paymentReference:     { type: 'string',   string: 'Reference' },
  recoveredAmount:      { type: 'decimal',  string: 'Recovered',    readonly: true },
  outstandingAmount:    { type: 'decimal',  string: 'Outstanding',  readonly: true },
  lastRecoveryRunId:    { type: 'many2one', string: 'Last run',     reference: 'hr_payroll_runs' },
  state:                { type: 'enum',     string: 'Status' },
  notes:                { type: 'text',     string: 'Notes' },
}

export const allHrmsLoansViews = [
  ...auto('hrlp', 'LoanProduct', productFields, {
    orderBy: ['productType', 'code'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Applications', icon: 'inbox', model: 'hr_loan_applications', domain: [['productId', '=', '{id}']] },
      { label: 'Agreements',   icon: 'file-text', model: 'hr_loan_agreements',  domain: [['productId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'productType', cardFields: ['code', 'name', 'maxAmount', 'maxTenureMonths', 'interestType'], header: 'name', subtitle: 'productType' },
  }),
  ...auto('hrla', 'LoanApplication', appFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',     name: 'My applications', domain: [['employeeId', '=', '{me}']] },
      { id: 'pending',  name: 'Pending review',  domain: [['state', 'in', ['submitted', 'manager_approved', 'hr_approved', 'finance_approved']]] },
      { id: 'team',     name: 'My team',         domain: [['managerId', '=', '{me}']] },
      { id: 'rejected', name: 'Rejected',        domain: [['state', '=', 'rejected']] },
      { id: 'disbursed',name: 'Disbursed',       domain: [['state', '=', 'disbursed']] },
    ],
    actions: ['loan_application_submit', 'loan_application_approve', 'loan_application_reject'],
    smartButtons: [
      { label: 'Agreement', icon: 'file-signature', model: 'hr_loan_agreements', domain: [['applicationId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'productId', 'requestedAmount', 'requestedTenureMonths', 'purposeCategory'], header: 'employeeId', subtitle: 'productId' },
  }),
  ...auto('hrlag', 'LoanAgreement', agreementFields, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'active',   name: 'Active',    domain: [['state', 'in', ['disbursed', 'active', 'arrears']]] },
      { id: 'arrears',  name: 'In arrears',domain: [['state', '=', 'arrears']] },
      { id: 'paid_off', name: 'Paid off',  domain: [['state', '=', 'paid_off']] },
      { id: 'mine',     name: 'Mine',      domain: [['employeeId', '=', '{me}']] },
    ],
    actions: ['loan_agreement_disburse', 'loan_agreement_mark_paid_off', 'loan_agreement_write_off'],
    smartButtons: [
      { label: 'Schedule',  icon: 'calendar-days', model: 'hr_loan_schedules',  domain: [['agreementId', '=', '{id}']] },
      { label: 'Repayments',icon: 'receipt',       model: 'hr_loan_repayments', domain: [['agreementId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'productId', 'principalAmount', 'outstandingBalance', 'tenureMonths'], header: 'employeeId', subtitle: 'productId' },
  }),
  ...auto('hrlsch', 'LoanSchedule', scheduleFields, {
    orderBy: ['agreementId', 'instalmentNumber'],
    filters: [
      { id: 'pending', name: 'Pending', domain: [['state', '=', 'pending']] },
      { id: 'overdue', name: 'Overdue', domain: [['state', '=', 'overdue']] },
      { id: 'paid',    name: 'Paid',    domain: [['state', '=', 'paid']] },
      { id: 'mine',    name: 'Mine',    domain: [['employeeId', '=', '{me}']] },
    ],
  }),
  ...auto('hrlrep', 'LoanRepayment', repayFields, {
    orderBy: ['-paymentDate'],
    filters: [
      { id: 'mine',    name: 'Mine',     domain: [['employeeId', '=', '{me}']] },
      { id: 'reversed',name: 'Reversed', domain: [['isReversed', '=', true]] },
    ],
  }),
  ...auto('hrsa', 'SalaryAdvance', advanceFields, {
    orderBy: ['-requestDate'],
    filters: [
      { id: 'mine',     name: 'Mine',     domain: [['employeeId', '=', '{me}']] },
      { id: 'pending',  name: 'Pending',  domain: [['state', '=', 'submitted']] },
      { id: 'paid',     name: 'Paid',     domain: [['state', 'in', ['paid', 'recovering']]] },
      { id: 'recovered',name: 'Recovered',domain: [['state', '=', 'recovered']] },
    ],
    actions: ['salary_advance_approve', 'salary_advance_mark_paid'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'advanceType', 'requestedAmount', 'requestDate', 'outstandingAmount'], header: 'employeeId', subtitle: 'advanceType' },
  }),
]

export { allHrmsLoansViews as allViews }
