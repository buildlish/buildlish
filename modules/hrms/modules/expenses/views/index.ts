/**
 * hrms.expenses views — categories, policies, expense reports
 * (approval-pipeline kanban + detailed multi-tab form), line items.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.expenses', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.expenses', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.expenses', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const categoryFields: FieldMap = {
  code:                   { type: 'string',   string: 'Code' },
  name:                   { type: 'string',   string: 'Name' },
  parentId:               { type: 'many2one', string: 'Parent',    reference: 'hr_expense_categories' },
  icon:                   { type: 'string',   string: 'Icon' },
  color:                  { type: 'color',    string: 'Color' },
  expenseKind:            { type: 'enum',     string: 'Kind' },
  requiresReceipt:        { type: 'boolean',  string: 'Receipt required' },
  receiptRequiredAbove:   { type: 'decimal',  string: 'Receipt above' },
  isReimbursable:         { type: 'boolean',  string: 'Reimbursable' },
  isBillableToClient:     { type: 'boolean',  string: 'Billable' },
  isTaxableBenefit:       { type: 'boolean',  string: 'Taxable benefit' },
  isPerDiem:              { type: 'boolean',  string: 'Per-diem' },
  perDiemAmount:          { type: 'decimal',  string: 'Per-diem amt' },
  perDiemCurrencyCode:    { type: 'string',   string: 'Per-diem currency' },
  glAccountCode:          { type: 'string',   string: 'GL account' },
  taxCode:                { type: 'string',   string: 'Tax code' },
  costCenterCode:         { type: 'string',   string: 'Cost center' },
  defaultPolicyId:        { type: 'many2one', string: 'Default policy', reference: 'hr_expense_policies' },
  sequence:               { type: 'integer',  string: 'Sequence' },
  isActive:               { type: 'boolean',  string: 'Active' },
  description:            { type: 'text',     string: 'Description' },
}

const policyFields: FieldMap = {
  code:                     { type: 'string',   string: 'Code' },
  name:                     { type: 'string',   string: 'Name' },
  categoryId:               { type: 'many2one', string: 'Category',   reference: 'hr_expense_categories' },
  payGradeId:               { type: 'many2one', string: 'Grade',      reference: 'hr_pay_grades' },
  departmentId:             { type: 'many2one', string: 'Department', reference: 'hr_departments' },
  countryCode:              { type: 'string',   string: 'Country' },
  city:                     { type: 'string',   string: 'City' },
  perTransactionLimit:      { type: 'decimal',  string: 'Per transaction' },
  dailyLimit:               { type: 'decimal',  string: 'Daily' },
  monthlyLimit:             { type: 'decimal',  string: 'Monthly' },
  yearlyLimit:              { type: 'decimal',  string: 'Yearly' },
  currencyCode:             { type: 'string',   string: 'Currency' },
  receiptRequired:          { type: 'boolean',  string: 'Receipt required' },
  receiptRequiredAbove:     { type: 'decimal',  string: 'Receipt above' },
  alcoholAllowed:           { type: 'boolean',  string: 'Alcohol allowed' },
  tipPercentMax:            { type: 'decimal',  string: 'Tip max %' },
  requireProjectCode:       { type: 'boolean',  string: 'Project code' },
  requireClientCode:        { type: 'boolean',  string: 'Client code' },
  requireAttendeeList:      { type: 'boolean',  string: 'Attendees' },
  autoApproveBelowAmount:   { type: 'decimal',  string: 'Auto-approve <' },
  requiresManagerApproval:  { type: 'boolean',  string: 'Manager approval' },
  requiresFinanceApproval:  { type: 'boolean',  string: 'Finance approval' },
  requiresHrApproval:       { type: 'boolean',  string: 'HR approval' },
  effectiveFrom:            { type: 'date',     string: 'Effective from' },
  effectiveTo:              { type: 'date',     string: 'Effective to' },
  isActive:                 { type: 'boolean',  string: 'Active' },
  sequence:                 { type: 'integer',  string: 'Sequence' },
  description:              { type: 'text',     string: 'Description' },
}

const reportFields: FieldMap = {
  code:                   { type: 'string',   string: 'Code' },
  name:                   { type: 'string',   string: 'Title' },
  employeeId:             { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  managerId:              { type: 'many2one', string: 'Manager',     reference: 'hr_employees' },
  departmentId:           { type: 'many2one', string: 'Department',  reference: 'hr_departments' },
  companyId:              { type: 'many2one', string: 'Company',     reference: 'companies' },
  reportType:             { type: 'enum',     string: 'Type' },
  purpose:                { type: 'text',     string: 'Purpose' },
  periodStart:            { type: 'date',     string: 'Period start' },
  periodEnd:              { type: 'date',     string: 'Period end' },
  travelStart:            { type: 'date',     string: 'Travel start' },
  travelEnd:              { type: 'date',     string: 'Travel end' },
  destination:            { type: 'string',   string: 'Destination' },
  projectCode:            { type: 'string',   string: 'Project' },
  clientCode:             { type: 'string',   string: 'Client' },
  costCenterCode:         { type: 'string',   string: 'Cost center' },
  billable:               { type: 'boolean',  string: 'Billable' },
  lineCount:              { type: 'integer',  string: 'Lines',          readonly: true },
  totalAmount:            { type: 'decimal',  string: 'Total',          readonly: true },
  reimbursableAmount:     { type: 'decimal',  string: 'Reimbursable',   readonly: true },
  nonReimbursableAmount:  { type: 'decimal',  string: 'Non-reimbursable',readonly: true },
  advanceAmount:          { type: 'decimal',  string: 'Advance' },
  netDueAmount:           { type: 'decimal',  string: 'Net due',        readonly: true },
  approvedAmount:         { type: 'decimal',  string: 'Approved',       readonly: true },
  rejectedAmount:         { type: 'decimal',  string: 'Rejected',       readonly: true },
  policyViolationCount:   { type: 'integer',  string: 'Policy issues',  readonly: true },
  receiptMissingCount:    { type: 'integer',  string: 'Missing receipts', readonly: true },
  currencyCode:           { type: 'string',   string: 'Currency' },
  currencyId:             { type: 'many2one', string: 'Currency',       reference: 'currencies' },
  submittedAt:            { type: 'datetime', string: 'Submitted',      readonly: true },
  managerApprovedAt:      { type: 'datetime', string: 'Mgr approved',   readonly: true },
  financeApprovedAt:      { type: 'datetime', string: 'Finance approved', readonly: true },
  hrApprovedAt:           { type: 'datetime', string: 'HR approved',    readonly: true },
  rejectedReason:         { type: 'text',     string: 'Rejection reason' },
  reimbursementMethod:    { type: 'enum',     string: 'Reimburse method' },
  payrollRunId:           { type: 'many2one', string: 'Payroll run',    reference: 'hr_payroll_runs' },
  payslipId:              { type: 'many2one', string: 'Payslip',        reference: 'hr_payslips' },
  paidAt:                 { type: 'datetime', string: 'Paid at',        readonly: true },
  paymentReference:       { type: 'string',   string: 'Payment ref' },
  state:                  { type: 'enum',     string: 'Status' },
  description:            { type: 'text',     string: 'Description' },
  privateNotes:           { type: 'text',     string: 'Private notes' },
}

const lineFields: FieldMap = {
  reportId:              { type: 'many2one', string: 'Report',       reference: 'hr_expense_reports' },
  employeeId:            { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  categoryId:            { type: 'many2one', string: 'Category',     reference: 'hr_expense_categories' },
  policyId:              { type: 'many2one', string: 'Policy',       reference: 'hr_expense_policies' },
  expenseDate:           { type: 'date',     string: 'Date' },
  sequence:              { type: 'integer',  string: '#' },
  description:           { type: 'string',   string: 'Description' },
  merchantName:          { type: 'string',   string: 'Merchant' },
  location:              { type: 'string',   string: 'Location' },
  attendeeCount:         { type: 'integer',  string: 'Attendees' },
  amount:                { type: 'decimal',  string: 'Amount' },
  taxAmount:             { type: 'decimal',  string: 'Tax' },
  tipAmount:             { type: 'decimal',  string: 'Tip' },
  netAmount:             { type: 'decimal',  string: 'Net' },
  quantity:              { type: 'decimal',  string: 'Qty' },
  unitPrice:             { type: 'decimal',  string: 'Unit price' },
  distanceKm:            { type: 'decimal',  string: 'Distance km' },
  mileageRate:           { type: 'decimal',  string: 'Mileage rate' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  exchangeRate:          { type: 'decimal',  string: 'FX rate' },
  baseAmount:            { type: 'decimal',  string: 'Base amount' },
  baseCurrencyCode:      { type: 'string',   string: 'Base currency' },
  paymentMethod:         { type: 'enum',     string: 'Payment method' },
  isReimbursable:        { type: 'boolean',  string: 'Reimbursable' },
  isBillableToClient:    { type: 'boolean',  string: 'Billable' },
  isPerDiem:             { type: 'boolean',  string: 'Per-diem' },
  receiptUrl:            { type: 'string',   string: 'Receipt URL' },
  receiptStatus:         { type: 'enum',     string: 'Receipt' },
  receiptOcrConfidence:  { type: 'decimal',  string: 'OCR confidence', readonly: true },
  projectCode:           { type: 'string',   string: 'Project' },
  clientCode:            { type: 'string',   string: 'Client' },
  costCenterCode:        { type: 'string',   string: 'Cost center' },
  glAccountCode:         { type: 'string',   string: 'GL account' },
  taxCode:                { type: 'string',  string: 'Tax code' },
  policyViolation:       { type: 'boolean',  string: 'Violation?' },
  policyViolationReason: { type: 'string',   string: 'Violation reason' },
  overrideApprovedBy:    { type: 'many2one', string: 'Override by',  reference: 'hr_employees' },
  approvedAmount:        { type: 'decimal',  string: 'Approved' },
  approverComment:       { type: 'text',     string: 'Approver comment' },
  state:                 { type: 'enum',     string: 'Status' },
}

export const allHrmsExpensesViews = [
  ...auto('hrec', 'ExpenseCategory', categoryFields, {
    orderBy: ['sequence', 'code'],
    smartButtons: [
      { label: 'Policies', icon: 'shield-check', model: 'hr_expense_policies', domain: [['categoryId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'expenseKind', cardFields: ['code', 'name', 'isReimbursable', 'isPerDiem'], header: 'name', subtitle: 'expenseKind' },
  }),
  ...auto('hrepol', 'ExpensePolicy', policyFields, {
    orderBy: ['sequence', 'code'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
  }),
  ...auto('hrer', 'ExpenseReport', reportFields, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'mine',      name: 'My reports',     domain: [['employeeId', '=', '{me}']] },
      { id: 'team',      name: 'My team',        domain: [['managerId', '=', '{me}']] },
      { id: 'pending',   name: 'Pending review', domain: [['state', 'in', ['submitted', 'manager_approved', 'finance_approved']]] },
      { id: 'paid',      name: 'Paid',           domain: [['state', '=', 'paid']] },
      { id: 'rejected',  name: 'Rejected',       domain: [['state', '=', 'rejected']] },
      { id: 'violations',name: 'Has violations', domain: [['policyViolationCount', '>', 0]] },
    ],
    actions: ['expense_report_submit', 'expense_report_approve', 'expense_report_reject', 'expense_report_return', 'expense_report_mark_paid'],
    smartButtons: [
      { label: 'Lines', icon: 'list', model: 'hr_expense_lines', domain: [['reportId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'reportType', 'totalAmount', 'currencyCode', 'periodStart'], header: 'name', subtitle: 'employeeId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'employeeId', 'reportType', 'state'] }],
      tabs: [
        { name: 'Overview',   groups: [
          { columns: 2, fields: ['purpose', 'managerId'] },
          { columns: 3, fields: ['periodStart', 'periodEnd', 'destination'] },
          { columns: 3, fields: ['travelStart', 'travelEnd', 'billable'] },
          { columns: 3, fields: ['projectCode', 'clientCode', 'costCenterCode'] },
        ]},
        { name: 'Amounts',    groups: [
          { columns: 4, fields: ['lineCount', 'totalAmount', 'currencyCode', 'currencyId'] },
          { columns: 3, fields: ['reimbursableAmount', 'nonReimbursableAmount', 'advanceAmount'] },
          { columns: 3, fields: ['netDueAmount', 'approvedAmount', 'rejectedAmount'] },
          { columns: 2, fields: ['policyViolationCount', 'receiptMissingCount'] },
        ]},
        { name: 'Approvals',  groups: [
          { columns: 3, fields: ['submittedAt', 'managerApprovedAt', 'financeApprovedAt'] },
          { columns: 1, fields: ['hrApprovedAt'] },
          { columns: 1, fields: ['rejectedReason'] },
        ]},
        { name: 'Reimbursement', groups: [
          { columns: 3, fields: ['reimbursementMethod', 'payrollRunId', 'payslipId'] },
          { columns: 2, fields: ['paidAt', 'paymentReference'] },
        ]},
        { name: 'Notes',      groups: [
          { columns: 1, fields: ['description'] },
          { columns: 1, fields: ['privateNotes'] },
        ]},
      ],
    },
  }),
  ...auto('hrel', 'ExpenseLine', lineFields, {
    orderBy: ['reportId', 'sequence'],
    filters: [
      { id: 'violations',     name: 'Violations',       domain: [['policyViolation', '=', true]] },
      { id: 'missing_receipt',name: 'Missing receipt',  domain: [['receiptStatus', '=', 'missing']] },
      { id: 'billable',       name: 'Billable',         domain: [['isBillableToClient', '=', true]] },
      { id: 'mine',           name: 'Mine',             domain: [['employeeId', '=', '{me}']] },
    ],
  }),
]

export { allHrmsExpensesViews as allViews }
