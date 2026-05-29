/**
 * hrms.leaves views — leave types, allocations, requests, public holidays.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.leaves', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.leaves', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.leaves', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const typeFields: FieldMap = {
  code:                    { type: 'string',  string: 'Code' },
  name:                    { type: 'string',  string: 'Name' },
  category:                { type: 'enum',    string: 'Category' },
  isPaid:                  { type: 'boolean', string: 'Paid' },
  payrollCode:             { type: 'string',  string: 'Payroll code' },
  allocationMode:          { type: 'enum',    string: 'Allocation mode' },
  defaultAnnualDays:       { type: 'decimal', string: 'Annual days' },
  accrualPerMonth:         { type: 'decimal', string: 'Accrual / month' },
  maxCarryoverDays:        { type: 'decimal', string: 'Max carryover' },
  maxConsecutiveDays:      { type: 'integer', string: 'Max consecutive' },
  countWeekends:           { type: 'boolean', string: 'Count weekends' },
  countPublicHolidays:     { type: 'boolean', string: 'Count holidays' },
  allowHalfDay:            { type: 'boolean', string: 'Allow half day' },
  allowHourly:             { type: 'boolean', string: 'Allow hourly' },
  requiresAttachment:      { type: 'boolean', string: 'Needs attachment' },
  requiresManagerApproval: { type: 'boolean', string: 'Manager approval' },
  requiresHrApproval:      { type: 'boolean', string: 'HR approval' },
  autoApprove:             { type: 'boolean', string: 'Auto approve' },
  minNoticeDays:           { type: 'integer', string: 'Min notice' },
  minTenureMonths:         { type: 'integer', string: 'Min tenure (mo)' },
  color:                   { type: 'color',   string: 'Color' },
  icon:                    { type: 'string',  string: 'Icon' },
  sequence:                { type: 'integer', string: 'Seq' },
  isActive:                { type: 'boolean', string: 'Active' },
  description:             { type: 'text',    string: 'Description' },
}

const allocationFields: FieldMap = {
  name:           { type: 'string',   string: 'Name' },
  employeeId:     { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  leaveTypeId:    { type: 'many2one', string: 'Leave type', reference: 'hr_leave_types' },
  periodStart:    { type: 'date',     string: 'From' },
  periodEnd:      { type: 'date',     string: 'To' },
  allocatedDays:  { type: 'decimal',  string: 'Allocated' },
  carryoverDays:  { type: 'decimal',  string: 'Carryover' },
  consumedDays:   { type: 'decimal',  string: 'Consumed',   readonly: true },
  remainingDays:  { type: 'decimal',  string: 'Remaining',  readonly: true },
  source:         { type: 'enum',     string: 'Source' },
  state:          { type: 'enum',     string: 'Status' },
  approverId:     { type: 'many2one', string: 'Approver',   reference: 'hr_employees' },
  approvedAt:     { type: 'datetime', string: 'Approved at' },
  notes:          { type: 'text',     string: 'Notes' },
}

const requestFields: FieldMap = {
  name:               { type: 'string',   string: 'Number' },
  employeeId:         { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  leaveTypeId:        { type: 'many2one', string: 'Leave type',   reference: 'hr_leave_types' },
  allocationId:       { type: 'many2one', string: 'Allocation',   reference: 'hr_leave_allocations' },
  departmentId:       { type: 'many2one', string: 'Department',   reference: 'hr_departments' },
  dateFrom:           { type: 'date',     string: 'From' },
  dateTo:             { type: 'date',     string: 'To' },
  halfDay:            { type: 'boolean',  string: 'Half day' },
  halfDayPeriod:      { type: 'enum',     string: 'Half period' },
  hours:              { type: 'decimal',  string: 'Hours' },
  numberOfDays:       { type: 'decimal',  string: 'Days',         readonly: true },
  reason:             { type: 'text',     string: 'Reason' },
  attachmentUrl:      { type: 'string',   string: 'Attachment' },
  coveredById:        { type: 'many2one', string: 'Covered by',   reference: 'hr_employees' },
  handoverNotes:      { type: 'text',     string: 'Handover' },
  state:              { type: 'enum',     string: 'Status' },
  submittedAt:        { type: 'datetime', string: 'Submitted at' },
  managerApproverId:  { type: 'many2one', string: 'Manager',      reference: 'hr_employees' },
  managerApprovedAt:  { type: 'datetime', string: 'Manager approved' },
  hrApproverId:       { type: 'many2one', string: 'HR',           reference: 'hr_employees' },
  hrApprovedAt:       { type: 'datetime', string: 'HR approved' },
  refusedById:        { type: 'many2one', string: 'Refused by',   reference: 'hr_employees' },
  refusalReason:      { type: 'string',   string: 'Refusal reason' },
}

const holidayFields: FieldMap = {
  name:          { type: 'string',   string: 'Name' },
  date:          { type: 'date',     string: 'Date' },
  endDate:       { type: 'date',     string: 'End' },
  countryCode:   { type: 'string',   string: 'Country' },
  regionCode:    { type: 'string',   string: 'Region' },
  companyId:     { type: 'many2one', string: 'Company',    reference: 'companies' },
  departmentId:  { type: 'many2one', string: 'Department', reference: 'hr_departments' },
  holidayType:   { type: 'enum',     string: 'Type' },
  isWorkingDay:  { type: 'boolean',  string: 'Working day' },
  isHalfDay:     { type: 'boolean',  string: 'Half day' },
  color:         { type: 'color',    string: 'Color' },
  description:   { type: 'text',     string: 'Description' },
}

export const allHrmsLeavesViews = [
  ...auto('hrlvt',  'LeaveType', typeFields, { orderBy: ['sequence', 'name'] }),
  ...auto('hrlva',  'LeaveAllocation', allocationFields, {
    orderBy: ['-periodStart', 'employeeId'],
    filters: [
      { id: 'draft',     name: 'Draft',     domain: [['state', '=', 'draft']] },
      { id: 'validated', name: 'Validated', domain: [['state', '=', 'validated']] },
      { id: 'refused',   name: 'Refused',   domain: [['state', '=', 'refused']] },
    ],
    actions: ['leave_allocation_validate', 'leave_allocation_refuse'],
  }),
  ...auto('hrlvr',  'LeaveRequest', requestFields, {
    orderBy: ['-dateFrom'],
    filters: [
      { id: 'submitted',         name: 'Pending',         domain: [['state', 'in', ['submitted', 'manager_approved']]] },
      { id: 'approved',          name: 'Approved',        domain: [['state', '=', 'approved']] },
      { id: 'refused',           name: 'Refused',         domain: [['state', '=', 'refused']] },
      { id: 'upcoming',          name: 'Upcoming',        domain: [['dateFrom', '>=', '{today}']] },
      { id: 'in_progress',       name: 'In progress',     domain: [['dateFrom', '<=', '{today}'], ['dateTo', '>=', '{today}'], ['state', '=', 'approved']] },
    ],
    actions: ['leave_request_submit', 'leave_request_manager_approve', 'leave_request_hr_approve', 'leave_request_refuse', 'leave_request_cancel'],
    listActions: ['leave_request_manager_approve', 'leave_request_hr_approve'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'leaveTypeId', 'dateFrom', 'dateTo', 'numberOfDays'], header: 'employeeId', subtitle: 'leaveTypeId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'employeeId', 'leaveTypeId', 'state'] }],
      tabs: [
        { name: 'Request',    groups: [
          { columns: 3, fields: ['dateFrom', 'dateTo', 'numberOfDays'] },
          { columns: 3, fields: ['halfDay', 'halfDayPeriod', 'hours'] },
          { columns: 1, fields: ['reason'] },
        ]},
        { name: 'Cover',      groups: [{ columns: 2, fields: ['coveredById', 'handoverNotes'] }] },
        { name: 'Documents',  groups: [{ columns: 1, fields: ['attachmentUrl'] }] },
        { name: 'Approval',   groups: [
          { columns: 3, fields: ['submittedAt', 'managerApproverId', 'managerApprovedAt'] },
          { columns: 3, fields: ['hrApproverId', 'hrApprovedAt', 'refusedById'] },
          { columns: 1, fields: ['refusalReason'] },
        ]},
      ],
    },
  }),
  ...auto('hrph',   'PublicHoliday', holidayFields, {
    orderBy: ['date'],
    filters: [
      { id: 'this_year', name: 'This year', domain: [['date', '>=', '{year_start}'], ['date', '<=', '{year_end}']] },
      { id: 'upcoming',  name: 'Upcoming',  domain: [['date', '>=', '{today}']] },
    ],
  }),
  ...auto('hrledg', 'LeaveLedgerEntry', {
    employeeId:           { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
    leaveTypeId:          { type: 'many2one', string: 'Leave type',   reference: 'hr_leave_types' },
    allocationId:         { type: 'many2one', string: 'Allocation',   reference: 'hr_leave_allocations' },
    leavePeriodCode:      { type: 'string',   string: 'Period' },
    entryType:            { type: 'enum',     string: 'Entry type' },
    direction:            { type: 'enum',     string: 'Direction' },
    days:                 { type: 'decimal',  string: 'Days' },
    fromDate:             { type: 'date',     string: 'From' },
    toDate:               { type: 'date',     string: 'To' },
    halfDay:              { type: 'boolean',  string: 'Half-day' },
    sourceTable:          { type: 'string',   string: 'Source table' },
    sourceId:             { type: 'string',   string: 'Source ID' },
    leaveRequestId:       { type: 'many2one', string: 'Request',      reference: 'hr_leave_requests' },
    runningBalance:       { type: 'decimal',  string: 'Balance after' },
    reason:               { type: 'string',   string: 'Reason' },
    initiatedByEmployeeId:{ type: 'many2one', string: 'Initiated by', reference: 'hr_employees' },
    isAutoComputed:       { type: 'boolean',  string: 'Auto' },
    isReversal:           { type: 'boolean',  string: 'Reversal' },
    reversesEntryId:      { type: 'many2one', string: 'Reverses',     reference: 'hr_leave_ledger_entries' },
    note:                 { type: 'text',     string: 'Note' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',     name: 'Mine',       domain: [['employeeId', '=', '{me}']] },
      { id: 'credits',  name: 'Credits',    domain: [['direction', '=', 'credit']] },
      { id: 'debits',   name: 'Debits',     domain: [['direction', '=', 'debit']] },
      { id: 'accruals', name: 'Accruals',   domain: [['entryType', 'in', ['monthly_accrual', 'quarterly_accrual', 'allocation']]] },
      { id: 'this_year',name: 'This year',  domain: [['fromDate', '>=', '{year_start}']] },
    ],
  }),
  ...auto('hrlpol', 'LeavePolicy', {
    code:                         { type: 'string',   string: 'Code' },
    name:                         { type: 'string',   string: 'Name' },
    companyId:                    { type: 'many2one', string: 'Company',         reference: 'companies' },
    countryCode:                  { type: 'string',   string: 'Country' },
    departmentId:                 { type: 'many2one', string: 'Department',      reference: 'hr_departments' },
    effectiveFrom:                { type: 'date',     string: 'Effective from' },
    effectiveTo:                  { type: 'date',     string: 'Effective to' },
    accrualMode:                  { type: 'enum',     string: 'Accrual mode' },
    carryForwardMode:             { type: 'enum',     string: 'CF mode' },
    maxCarryForwardDays:          { type: 'decimal',  string: 'Max CF days' },
    carryForwardExpiryMonths:     { type: 'integer',  string: 'CF expiry months' },
    allowEncashment:              { type: 'boolean',  string: 'Encashment allowed' },
    maxEncashmentDaysPerYear:     { type: 'decimal',  string: 'Max encash/yr' },
    encashmentFormula:            { type: 'text',     string: 'Encash formula' },
    weekendIsHolidayList:         { type: 'string',   string: 'Weekend list' },
    includeWeekendsInLeaveDays:   { type: 'boolean',  string: 'Include weekends' },
    includePublicHolidaysInLeaveDays: { type: 'boolean', string: 'Include holidays' },
    requireBackup:                { type: 'boolean',  string: 'Backup required' },
    requireHandoverDoc:           { type: 'boolean',  string: 'Handover doc' },
    maxConsecutiveDays:           { type: 'integer',  string: 'Max consecutive days' },
    blackoutEnforce:              { type: 'boolean',  string: 'Enforce blackouts' },
    state:                        { type: 'enum',     string: 'Status' },
    version:                      { type: 'integer',  string: 'Version' },
    description:                  { type: 'text',     string: 'Description' },
    eligibilityRule:              { type: 'text',     string: 'Eligibility rule' },
  }, {
    orderBy: ['-effectiveFrom'],
    filters: [
      { id: 'active', name: 'Active', domain: [['state', '=', 'active']] },
    ],
    smartButtons: [
      { label: 'Assignments', icon: 'users', model: 'hr_leave_policy_assignments', domain: [['policyId', '=', '{id}']] },
    ],
  }),
  ...auto('hrlpa', 'LeavePolicyAssignment', {
    code:                           { type: 'string',   string: 'Code' },
    employeeId:                     { type: 'many2one', string: 'Employee',  reference: 'hr_employees' },
    policyId:                       { type: 'many2one', string: 'Policy',    reference: 'hr_leave_policies' },
    leavePeriodCode:                { type: 'string',   string: 'Period' },
    effectiveFrom:                  { type: 'date',     string: 'From' },
    effectiveTo:                    { type: 'date',     string: 'To' },
    assignmentSource:               { type: 'enum',     string: 'Source' },
    proRated:                       { type: 'boolean',  string: 'Pro-rated' },
    proRationStartDate:             { type: 'date',     string: 'Pro-ration start' },
    proRationDays:                  { type: 'integer',  string: 'Pro-ration days' },
    carryForwardFromAssignmentId:   { type: 'many2one', string: 'CF from',   reference: 'hr_leave_policy_assignments' },
    carryForwardDays:               { type: 'decimal',  string: 'CF days' },
    appliedAt:                      { type: 'datetime', string: 'Applied at', readonly: true },
    appliedByEmployeeId:            { type: 'many2one', string: 'Applied by', reference: 'hr_employees' },
    revokedAt:                      { type: 'datetime', string: 'Revoked at', readonly: true },
    revokeReason:                   { type: 'string',   string: 'Revoke reason' },
    state:                          { type: 'enum',     string: 'Status' },
  }, {
    orderBy: ['-effectiveFrom'],
    filters: [
      { id: 'mine',     name: 'Mine',     domain: [['employeeId', '=', '{me}']] },
      { id: 'applied',  name: 'Applied',  domain: [['state', '=', 'applied']] },
      { id: 'scheduled',name: 'Scheduled',domain: [['state', '=', 'scheduled']] },
    ],
    actions: ['leave_policy_assignment_apply', 'leave_policy_assignment_revoke'],
  }),
  ...auto('hrlbl', 'LeaveBlockList', {
    code:                      { type: 'string',   string: 'Code' },
    name:                      { type: 'string',   string: 'Name' },
    reason:                    { type: 'text',     string: 'Reason' },
    blockReasonKind:           { type: 'enum',     string: 'Reason kind' },
    companyId:                 { type: 'many2one', string: 'Company',  reference: 'companies' },
    countryCode:               { type: 'string',   string: 'Country' },
    fromDate:                  { type: 'date',     string: 'From' },
    toDate:                    { type: 'date',     string: 'To' },
    allowEmergencyLeave:       { type: 'boolean',  string: 'Allow emergency' },
    allowHrOverride:           { type: 'boolean',  string: 'Allow HR override' },
    overrideRoleCode:          { type: 'string',   string: 'Override role' },
    requireDirectorApproval:   { type: 'boolean',  string: 'Director approval' },
    isActive:                  { type: 'boolean',  string: 'Active' },
    sequence:                  { type: 'integer',  string: 'Sequence' },
  }, {
    orderBy: ['-fromDate'],
    filters: [
      { id: 'active',   name: 'Active',   domain: [['isActive', '=', true]] },
      { id: 'current',  name: 'Current',  domain: [['fromDate', '<=', '{today}'], ['toDate', '>=', '{today}']] },
      { id: 'upcoming', name: 'Upcoming', domain: [['fromDate', '>', '{today}']] },
    ],
  }),
  ...auto('hrlen', 'LeaveEncashment', {
    code:                       { type: 'string',   string: 'Code' },
    employeeId:                 { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
    leaveTypeId:                { type: 'many2one', string: 'Leave type',       reference: 'hr_leave_types' },
    leavePolicyAssignmentId:    { type: 'many2one', string: 'Policy assignment',reference: 'hr_leave_policy_assignments' },
    fnfStatementId:             { type: 'many2one', string: 'FNF statement',    reference: 'hr_full_and_final_statements' },
    encashmentReason:           { type: 'enum',     string: 'Reason' },
    eligibleDays:               { type: 'decimal',  string: 'Eligible days' },
    requestedDays:              { type: 'decimal',  string: 'Requested days' },
    approvedDays:               { type: 'decimal',  string: 'Approved days' },
    periodStart:                { type: 'date',     string: 'Period start' },
    periodEnd:                  { type: 'date',     string: 'Period end' },
    basisType:                  { type: 'enum',     string: 'Basis' },
    ratePerDay:                 { type: 'decimal',  string: 'Rate / day' },
    grossAmount:                { type: 'decimal',  string: 'Gross' },
    taxAmount:                  { type: 'decimal',  string: 'Tax' },
    netAmount:                  { type: 'decimal',  string: 'Net' },
    currencyCode:               { type: 'string',   string: 'Currency' },
    requestedAt:                { type: 'datetime', string: 'Requested at',     readonly: true },
    managerApprovedAt:          { type: 'datetime', string: 'Mgr approved',     readonly: true },
    hrApprovedAt:               { type: 'datetime', string: 'HR approved',      readonly: true },
    paidAt:                     { type: 'datetime', string: 'Paid at',          readonly: true },
    payrollRunId:               { type: 'many2one', string: 'Payroll run',      reference: 'hr_payroll_runs' },
    payslipId:                  { type: 'many2one', string: 'Payslip',          reference: 'hr_payslips' },
    state:                      { type: 'enum',     string: 'Status' },
    notes:                      { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-requestedAt'],
    filters: [
      { id: 'mine',    name: 'Mine',    domain: [['employeeId', '=', '{me}']] },
      { id: 'pending', name: 'Pending', domain: [['state', 'in', ['submitted', 'manager_approved']]] },
      { id: 'paid',    name: 'Paid',    domain: [['state', '=', 'paid']] },
    ],
    actions: ['leave_encashment_approve', 'leave_encashment_mark_paid'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'leaveTypeId', 'approvedDays', 'netAmount', 'encashmentReason'], header: 'employeeId', subtitle: 'leaveTypeId' },
  }),
  ...auto('hrcomp', 'CompensatoryLeaveRequest', {
    code:                      { type: 'string',   string: 'Code' },
    employeeId:                { type: 'many2one', string: 'Employee',  reference: 'hr_employees' },
    managerId:                 { type: 'many2one', string: 'Manager',   reference: 'hr_employees' },
    leaveTypeId:               { type: 'many2one', string: 'Leave type',reference: 'hr_leave_types' },
    leavePolicyAssignmentId:   { type: 'many2one', string: 'Policy assignment', reference: 'hr_leave_policy_assignments' },
    workDate:                  { type: 'date',     string: 'Work date' },
    workReason:                { type: 'enum',     string: 'Work reason' },
    hoursWorked:               { type: 'decimal',  string: 'Hours' },
    creditedDays:              { type: 'decimal',  string: 'Credited days' },
    sourceAttendanceId:        { type: 'many2one', string: 'Attendance',reference: 'hr_attendances' },
    sourceShiftId:             { type: 'many2one', string: 'Shift',     reference: 'hr_shifts' },
    expiryDate:                { type: 'date',     string: 'Expires' },
    requestedAt:               { type: 'datetime', string: 'Requested', readonly: true },
    managerApprovedAt:         { type: 'datetime', string: 'Mgr approved', readonly: true },
    hrApprovedAt:              { type: 'datetime', string: 'HR approved', readonly: true },
    justification:             { type: 'text',     string: 'Justification' },
    state:                     { type: 'enum',     string: 'Status' },
  }, {
    orderBy: ['-workDate'],
    filters: [
      { id: 'mine',     name: 'Mine',     domain: [['employeeId', '=', '{me}']] },
      { id: 'pending',  name: 'Pending',  domain: [['state', 'in', ['submitted', 'manager_approved']]] },
      { id: 'credited', name: 'Credited', domain: [['state', '=', 'credited']] },
    ],
    actions: ['comp_leave_approve', 'comp_leave_reject'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'workDate', 'workReason', 'hoursWorked', 'creditedDays'], header: 'employeeId', subtitle: 'workReason' },
  }),
]

export { allHrmsLeavesViews as allViews }
