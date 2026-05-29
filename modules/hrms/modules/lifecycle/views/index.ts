/**
 * hrms.lifecycle views — change-event ledger, promotion/transfer
 * forms with before/after snapshots, grievance pipeline kanban,
 * appointment-letter generation form, FNF settlement with line items.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.lifecycle', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.lifecycle', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.lifecycle', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const eventFields: FieldMap = {
  employeeId:              { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  eventType:               { type: 'enum',     string: 'Event' },
  effectiveDate:           { type: 'date',     string: 'Effective' },
  sourceTable:             { type: 'string',   string: 'Source table' },
  sourceId:                { type: 'string',   string: 'Source ID' },
  fieldName:               { type: 'string',   string: 'Field' },
  previousValue:           { type: 'string',   string: 'Previous value' },
  newValue:                { type: 'string',   string: 'New value' },
  summary:                 { type: 'string',   string: 'Summary' },
  initiatedByEmployeeId:   { type: 'many2one', string: 'Initiated by',     reference: 'hr_employees' },
  approvedByEmployeeId:    { type: 'many2one', string: 'Approved by',      reference: 'hr_employees' },
  reason:                  { type: 'text',     string: 'Reason' },
  isReversal:              { type: 'boolean',  string: 'Reversal' },
  reversesEventId:         { type: 'many2one', string: 'Reverses',         reference: 'hr_employee_change_events' },
}

const promotionFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  employeeId:                 { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  companyId:                  { type: 'many2one', string: 'Company',          reference: 'companies' },
  promotionType:              { type: 'enum',     string: 'Type' },
  promotionDate:              { type: 'date',     string: 'Promotion date' },
  announcementDate:           { type: 'date',     string: 'Announced' },
  effectiveDate:              { type: 'date',     string: 'Effective' },
  previousJobPositionId:      { type: 'many2one', string: 'Prev position',    reference: 'hr_job_positions' },
  newJobPositionId:           { type: 'many2one', string: 'New position',     reference: 'hr_job_positions' },
  previousDepartmentId:       { type: 'many2one', string: 'Prev department',  reference: 'hr_departments' },
  newDepartmentId:            { type: 'many2one', string: 'New department',   reference: 'hr_departments' },
  previousPayGradeId:         { type: 'many2one', string: 'Prev grade',       reference: 'hr_pay_grades' },
  newPayGradeId:              { type: 'many2one', string: 'New grade',        reference: 'hr_pay_grades' },
  previousManagerId:          { type: 'many2one', string: 'Prev manager',     reference: 'hr_employees' },
  newManagerId:               { type: 'many2one', string: 'New manager',      reference: 'hr_employees' },
  previousJobTitle:           { type: 'string',   string: 'Prev title' },
  newJobTitle:                { type: 'string',   string: 'New title' },
  currentBase:                { type: 'decimal',  string: 'Current base' },
  revisedBase:                { type: 'decimal',  string: 'Revised base' },
  currentTotalCash:           { type: 'decimal',  string: 'Current TC' },
  revisedTotalCash:           { type: 'decimal',  string: 'Revised TC' },
  incrementPercent:           { type: 'decimal',  string: 'Increment %' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  salaryRevisionId:           { type: 'many2one', string: 'Salary revision',  reference: 'hr_salary_revisions' },
  appraisalId:                { type: 'many2one', string: 'Appraisal',        reference: 'hr_appraisals' },
  cycleId:                    { type: 'many2one', string: 'Cycle',            reference: 'hr_increment_cycles' },
  appointmentLetterId:        { type: 'many2one', string: 'Letter',           reference: 'hr_appointment_letters' },
  justification:              { type: 'text',     string: 'Justification' },
  initiatedByEmployeeId:      { type: 'many2one', string: 'Initiated by',     reference: 'hr_employees' },
  managerApprovedAt:          { type: 'datetime', string: 'Mgr approved',     readonly: true },
  hrApprovedAt:               { type: 'datetime', string: 'HR approved',      readonly: true },
  executiveApprovedAt:        { type: 'datetime', string: 'Exec approved',    readonly: true },
  communicatedAt:             { type: 'datetime', string: 'Communicated',     readonly: true },
  state:                      { type: 'enum',     string: 'Status' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const transferFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  employeeId:                 { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  transferType:               { type: 'enum',     string: 'Type' },
  transferDate:               { type: 'date',     string: 'Transfer date' },
  effectiveDate:              { type: 'date',     string: 'Effective' },
  previousCompanyId:          { type: 'many2one', string: 'Prev company',     reference: 'companies' },
  newCompanyId:               { type: 'many2one', string: 'New company',      reference: 'companies' },
  previousDepartmentId:       { type: 'many2one', string: 'Prev department',  reference: 'hr_departments' },
  newDepartmentId:            { type: 'many2one', string: 'New department',   reference: 'hr_departments' },
  previousManagerId:          { type: 'many2one', string: 'Prev manager',     reference: 'hr_employees' },
  newManagerId:               { type: 'many2one', string: 'New manager',      reference: 'hr_employees' },
  previousJobPositionId:      { type: 'many2one', string: 'Prev position',    reference: 'hr_job_positions' },
  newJobPositionId:           { type: 'many2one', string: 'New position',     reference: 'hr_job_positions' },
  previousLocationCity:       { type: 'string',   string: 'Prev city' },
  previousLocationCountry:    { type: 'string',   string: 'Prev country' },
  newLocationCity:            { type: 'string',   string: 'New city' },
  newLocationCountry:         { type: 'string',   string: 'New country' },
  previousWorkMode:           { type: 'enum',     string: 'Prev work mode' },
  newWorkMode:                { type: 'enum',     string: 'New work mode' },
  isPaidByNewCompany:         { type: 'boolean',  string: 'New company pays' },
  relocationAllowance:        { type: 'decimal',  string: 'Relocation allowance' },
  relocationCurrencyCode:     { type: 'string',   string: 'Reloc currency' },
  visaRequired:               { type: 'boolean',  string: 'Visa required' },
  visaStatus:                 { type: 'enum',     string: 'Visa status' },
  returnDate:                 { type: 'date',     string: 'Return date' },
  secondmentDurationMonths:   { type: 'integer',  string: 'Secondment months' },
  secondmentDeliverable:      { type: 'text',     string: 'Deliverable' },
  justification:              { type: 'text',     string: 'Justification' },
  initiatedByEmployeeId:      { type: 'many2one', string: 'Initiated by',     reference: 'hr_employees' },
  managerApprovedAt:          { type: 'datetime', string: 'Mgr approved',     readonly: true },
  hrApprovedAt:               { type: 'datetime', string: 'HR approved',      readonly: true },
  communicatedAt:             { type: 'datetime', string: 'Communicated',     readonly: true },
  state:                      { type: 'enum',     string: 'Status' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const grievanceTypeFields: FieldMap = {
  code:                     { type: 'string',  string: 'Code' },
  name:                     { type: 'string',  string: 'Name' },
  severity:                 { type: 'enum',    string: 'Severity' },
  category:                 { type: 'enum',    string: 'Category' },
  slaResponseHours:         { type: 'integer', string: 'SLA response hours' },
  slaResolutionHours:       { type: 'integer', string: 'SLA resolution hours' },
  defaultInvestigatorRole:  { type: 'string',  string: 'Investigator role' },
  defaultIsConfidential:    { type: 'boolean', string: 'Confidential' },
  allowsAnonymous:          { type: 'boolean', string: 'Allows anonymous' },
  escalateAfterHours:       { type: 'integer', string: 'Escalate after (h)' },
  escalateToRole:           { type: 'string',  string: 'Escalate to' },
  isActive:                 { type: 'boolean', string: 'Active' },
  sequence:                 { type: 'integer', string: 'Sequence' },
  description:              { type: 'text',    string: 'Description' },
}

const grievanceFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  title:                      { type: 'string',   string: 'Title' },
  typeId:                     { type: 'many2one', string: 'Type',             reference: 'hr_grievance_types' },
  severity:                   { type: 'enum',     string: 'Severity' },
  raisedByEmployeeId:         { type: 'many2one', string: 'Raised by',        reference: 'hr_employees' },
  raisedAnonymously:          { type: 'boolean',  string: 'Anonymous' },
  affectedEmployeeId:         { type: 'many2one', string: 'Affected',         reference: 'hr_employees' },
  againstEmployeeId:          { type: 'many2one', string: 'Against',          reference: 'hr_employees' },
  departmentId:               { type: 'many2one', string: 'Department',       reference: 'hr_departments' },
  isConfidential:             { type: 'boolean',  string: 'Confidential' },
  isProtectedDisclosure:      { type: 'boolean',  string: 'Whistleblower' },
  investigatorEmployeeId:     { type: 'many2one', string: 'Investigator',     reference: 'hr_employees' },
  investigatorRoleCode:       { type: 'string',   string: 'Investigator role' },
  sponsoredByEmployeeId:      { type: 'many2one', string: 'Sponsor',          reference: 'hr_employees' },
  raisedAt:                   { type: 'datetime', string: 'Raised at',        readonly: true },
  acknowledgedAt:             { type: 'datetime', string: 'Acknowledged',     readonly: true },
  investigationStartedAt:     { type: 'datetime', string: 'Investigation',    readonly: true },
  resolutionProposedAt:       { type: 'datetime', string: 'Resolution prop.', readonly: true },
  resolvedAt:                 { type: 'datetime', string: 'Resolved at',      readonly: true },
  escalatedAt:                { type: 'datetime', string: 'Escalated at',     readonly: true },
  slaResponseDueAt:           { type: 'datetime', string: 'SLA response due' },
  slaResolutionDueAt:         { type: 'datetime', string: 'SLA resolution due' },
  isOverdue:                  { type: 'boolean',  string: 'Overdue',          readonly: true },
  desiredResolution:          { type: 'text',     string: 'Desired resolution' },
  proposedResolution:         { type: 'text',     string: 'Proposed resolution' },
  finalResolution:            { type: 'text',     string: 'Final resolution' },
  resolutionType:             { type: 'enum',     string: 'Resolution type' },
  employeeSatisfaction:       { type: 'integer',  string: 'Satisfaction' },
  employeeAckAt:              { type: 'datetime', string: 'Employee ack',     readonly: true },
  summary:                    { type: 'text',     string: 'Summary' },
  detailedNarrative:          { type: 'text',     string: 'Narrative' },
  investigationNotes:         { type: 'text',     string: 'Investigation notes' },
  privateHrNote:              { type: 'text',     string: 'HR note' },
  state:                      { type: 'enum',     string: 'Status' },
}

const letterFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  letterTitle:                { type: 'string',   string: 'Title' },
  letterType:                 { type: 'enum',     string: 'Type' },
  employeeId:                 { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  applicantId:                { type: 'many2one', string: 'Applicant',        reference: 'hr_applicants' },
  documentTemplateId:         { type: 'many2one', string: 'Template',         reference: 'hr_document_templates' },
  issueDate:                  { type: 'date',     string: 'Issue date' },
  effectiveDate:              { type: 'date',     string: 'Effective' },
  deadlineToAccept:           { type: 'date',     string: 'Accept by' },
  language:                   { type: 'string',   string: 'Language' },
  letterPdfUrl:               { type: 'string',   string: 'PDF URL' },
  coverLetterUrl:             { type: 'string',   string: 'Cover URL' },
  promotionId:                { type: 'many2one', string: 'Promotion',        reference: 'hr_employee_promotions' },
  transferId:                 { type: 'many2one', string: 'Transfer',         reference: 'hr_employee_transfers' },
  contractId:                 { type: 'many2one', string: 'Contract',         reference: 'hr_employment_contracts' },
  salaryRevisionId:           { type: 'many2one', string: 'Revision',         reference: 'hr_salary_revisions' },
  annualCtc:                  { type: 'decimal',  string: 'Annual CTC' },
  monthlyBase:                { type: 'decimal',  string: 'Monthly base' },
  signOnBonus:                { type: 'decimal',  string: 'Sign-on bonus' },
  relocationAllowance:        { type: 'decimal',  string: 'Relocation allowance' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  targetJoiningDate:          { type: 'date',     string: 'Target joining' },
  probationMonths:            { type: 'integer',  string: 'Probation months' },
  noticePeriodDays:           { type: 'integer',  string: 'Notice period days' },
  benefitsSummary:            { type: 'text',     string: 'Benefits' },
  requiresEsign:              { type: 'boolean',  string: 'E-sign required' },
  esignProvider:              { type: 'enum',     string: 'E-sign provider' },
  esignReference:             { type: 'string',   string: 'E-sign ref' },
  esignedAt:                  { type: 'datetime', string: 'E-signed at',      readonly: true },
  esignAuditUrl:              { type: 'string',   string: 'E-sign audit' },
  employeeAcceptedAt:         { type: 'datetime', string: 'Accepted at',      readonly: true },
  employeeDeclinedAt:         { type: 'datetime', string: 'Declined at',      readonly: true },
  declineReason:              { type: 'text',     string: 'Decline reason' },
  counterOfferRequested:      { type: 'boolean',  string: 'Counter-offer' },
  counterOfferDetails:        { type: 'text',     string: 'Counter-offer details' },
  documentId:                 { type: 'many2one', string: 'Document',         reference: 'hr_documents' },
  issuedByEmployeeId:         { type: 'many2one', string: 'Issued by',        reference: 'hr_employees' },
  body:                       { type: 'text',     string: 'Body' },
  state:                      { type: 'enum',     string: 'Status' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const fnfFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  employeeId:                 { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  companyId:                  { type: 'many2one', string: 'Company',          reference: 'companies' },
  onboardingPlanId:           { type: 'many2one', string: 'Exit plan',        reference: 'hr_onboarding_plans' },
  exitInterviewId:            { type: 'many2one', string: 'Exit interview',   reference: 'hr_exit_interviews' },
  separationType:             { type: 'enum',     string: 'Separation type' },
  dateOfJoining:              { type: 'date',     string: 'Joining' },
  noticeStartDate:            { type: 'date',     string: 'Notice start' },
  lastWorkingDate:            { type: 'date',     string: 'Last working day' },
  relievingDate:              { type: 'date',     string: 'Relieving' },
  transactionDate:            { type: 'date',     string: 'Transaction date' },
  settlementDueDate:          { type: 'date',     string: 'Due by' },
  serviceMonths:              { type: 'integer',  string: 'Service months',   readonly: true },
  serviceYears:               { type: 'decimal',  string: 'Service years',    readonly: true },
  payablesTotal:              { type: 'decimal',  string: 'Payables',         readonly: true },
  receivablesTotal:           { type: 'decimal',  string: 'Receivables',      readonly: true },
  grossSettlement:            { type: 'decimal',  string: 'Gross',            readonly: true },
  taxWithheld:                { type: 'decimal',  string: 'Tax' },
  netSettlement:              { type: 'decimal',  string: 'Net',              readonly: true },
  finalSalaryAmount:          { type: 'decimal',  string: 'Final salary' },
  leaveEncashmentAmount:      { type: 'decimal',  string: 'Leave encashment' },
  leaveEncashmentDays:        { type: 'decimal',  string: 'Encashment days' },
  gratuityAmount:             { type: 'decimal',  string: 'Gratuity' },
  noticePayAdjustment:        { type: 'decimal',  string: 'Notice pay adj' },
  advanceRecoveryAmount:      { type: 'decimal',  string: 'Advance recovery' },
  loanOutstandingAmount:      { type: 'decimal',  string: 'Loan outstanding' },
  assetRecoveryAmount:        { type: 'decimal',  string: 'Asset recovery' },
  trainingBondAmount:         { type: 'decimal',  string: 'Training bond' },
  arrearsAmount:              { type: 'decimal',  string: 'Arrears' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  currencyId:                 { type: 'many2one', string: 'Currency',         reference: 'currencies' },
  payrollRunId:               { type: 'many2one', string: 'Payroll run',      reference: 'hr_payroll_runs' },
  payslipId:                  { type: 'many2one', string: 'Payslip',          reference: 'hr_payslips' },
  bankTransferReference:      { type: 'string',   string: 'Bank ref' },
  settledAt:                  { type: 'datetime', string: 'Settled at',       readonly: true },
  paymentMethod:              { type: 'enum',     string: 'Payment method' },
  hrApprovedAt:               { type: 'datetime', string: 'HR approved',      readonly: true },
  financeApprovedAt:          { type: 'datetime', string: 'Finance approved', readonly: true },
  employeeAckAt:              { type: 'datetime', string: 'Employee ack',     readonly: true },
  employeeAckSignatureUrl:    { type: 'string',   string: 'Ack signature' },
  relievingLetterId:          { type: 'many2one', string: 'Relieving letter', reference: 'hr_appointment_letters' },
  experienceLetterId:         { type: 'many2one', string: 'Experience letter',reference: 'hr_appointment_letters' },
  state:                      { type: 'enum',     string: 'Status' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const fnfLineFields: FieldMap = {
  statementId:    { type: 'many2one', string: 'Statement',  reference: 'hr_full_and_final_statements' },
  sequence:       { type: 'integer',  string: '#' },
  direction:      { type: 'enum',     string: 'Direction' },
  lineKind:       { type: 'enum',     string: 'Kind' },
  description:    { type: 'string',   string: 'Description' },
  quantity:       { type: 'decimal',  string: 'Qty' },
  rate:           { type: 'decimal',  string: 'Rate' },
  amount:         { type: 'decimal',  string: 'Amount' },
  currencyCode:   { type: 'string',   string: 'Currency' },
  sourceTable:    { type: 'string',   string: 'Source table' },
  sourceId:       { type: 'string',   string: 'Source ID' },
  glAccountCode:  { type: 'string',   string: 'GL account' },
  costCenterCode: { type: 'string',   string: 'Cost center' },
  taxApplicable:  { type: 'boolean',  string: 'Tax applies' },
  taxRate:        { type: 'decimal',  string: 'Tax %' },
  taxAmount:      { type: 'decimal',  string: 'Tax amount' },
  isAutoComputed: { type: 'boolean',  string: 'Auto' },
  isWaived:       { type: 'boolean',  string: 'Waived' },
  waivedReason:   { type: 'string',   string: 'Waived reason' },
  notes:          { type: 'text',     string: 'Notes' },
}

export const allHrmsLifecycleViews = [
  ...auto('hrevt', 'EmployeeChangeEvent', eventFields, {
    orderBy: ['-effectiveDate'],
    filters: [
      { id: 'mine',       name: 'Mine',         domain: [['employeeId', '=', '{me}']] },
      { id: 'this_year',  name: 'This year',    domain: [['effectiveDate', '>=', '{year_start}']] },
      { id: 'promotions', name: 'Promotions',   domain: [['eventType', '=', 'promotion']] },
      { id: 'transfers',  name: 'Transfers',    domain: [['eventType', '=', 'transfer']] },
      { id: 'salary',     name: 'Salary',       domain: [['eventType', '=', 'salary_revision']] },
    ],
  }),
  ...auto('hrprom', 'EmployeePromotion', promotionFields, {
    orderBy: ['-effectiveDate'],
    filters: [
      { id: 'pending',     name: 'Pending',     domain: [['state', '=', 'pending_approval']] },
      { id: 'approved',    name: 'Approved',    domain: [['state', '=', 'approved']] },
      { id: 'effective',   name: 'Effective',   domain: [['state', '=', 'effective']] },
      { id: 'this_year',   name: 'This year',   domain: [['effectiveDate', '>=', '{year_start}']] },
    ],
    actions: ['employee_promotion_approve', 'employee_promotion_reject'],
    smartButtons: [
      { label: 'Letter', icon: 'file-text', model: 'hr_appointment_letters', domain: [['promotionId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'previousJobPositionId', 'newJobPositionId', 'incrementPercent', 'effectiveDate'], header: 'employeeId', subtitle: 'newJobPositionId' },
  }),
  ...auto('hrtrn', 'EmployeeTransfer', transferFields, {
    orderBy: ['-effectiveDate'],
    filters: [
      { id: 'pending',  name: 'Pending', domain: [['state', '=', 'pending_approval']] },
      { id: 'visa',     name: 'Visa',    domain: [['state', '=', 'visa_in_progress']] },
      { id: 'effective',name: 'Effective',domain: [['state', '=', 'effective']] },
    ],
    actions: ['employee_transfer_approve'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'previousDepartmentId', 'newDepartmentId', 'newLocationCity', 'effectiveDate'], header: 'employeeId', subtitle: 'transferType' },
  }),
  ...auto('hrgt', 'GrievanceType', grievanceTypeFields, {
    orderBy: ['sequence', 'code'],
  }),
  ...auto('hrgr', 'EmployeeGrievance', grievanceFields, {
    orderBy: ['-raisedAt'],
    filters: [
      { id: 'mine',          name: 'Raised by me',  domain: [['raisedByEmployeeId', '=', '{me}']] },
      { id: 'open',          name: 'Open',          domain: [['state', 'in', ['submitted', 'acknowledged', 'investigating', 'resolution_proposed']]] },
      { id: 'overdue',       name: 'Overdue',       domain: [['isOverdue', '=', true]] },
      { id: 'critical',      name: 'Critical',      domain: [['severity', 'in', ['critical', 'protected_disclosure']]] },
      { id: 'whistleblower', name: 'Whistleblower', domain: [['isProtectedDisclosure', '=', true]] },
      { id: 'resolved',      name: 'Resolved',      domain: [['state', '=', 'resolved']] },
    ],
    actions: ['grievance_acknowledge', 'grievance_start_investigation', 'grievance_resolve', 'grievance_escalate'],
    kanban: { groupBy: 'state', cardFields: ['title', 'severity', 'typeId', 'raisedAt', 'investigatorEmployeeId'], header: 'title', subtitle: 'severity' },
    formLayout: {
      header: [{ columns: 4, fields: ['title', 'typeId', 'severity', 'state'] }],
      tabs: [
        { name: 'Complainant', groups: [
          { columns: 3, fields: ['raisedByEmployeeId', 'raisedAnonymously', 'departmentId'] },
          { columns: 2, fields: ['affectedEmployeeId', 'againstEmployeeId'] },
          { columns: 1, fields: ['summary'] },
          { columns: 1, fields: ['detailedNarrative'] },
        ]},
        { name: 'Investigation', groups: [
          { columns: 3, fields: ['investigatorEmployeeId', 'investigatorRoleCode', 'sponsoredByEmployeeId'] },
          { columns: 4, fields: ['raisedAt', 'acknowledgedAt', 'investigationStartedAt', 'resolvedAt'] },
          { columns: 3, fields: ['slaResponseDueAt', 'slaResolutionDueAt', 'isOverdue'] },
          { columns: 1, fields: ['investigationNotes'] },
        ]},
        { name: 'Resolution', groups: [
          { columns: 1, fields: ['desiredResolution'] },
          { columns: 1, fields: ['proposedResolution'] },
          { columns: 2, fields: ['resolutionType', 'employeeSatisfaction'] },
          { columns: 1, fields: ['finalResolution'] },
          { columns: 1, fields: ['employeeAckAt'] },
        ]},
        { name: 'Privacy', groups: [
          { columns: 3, fields: ['isConfidential', 'isProtectedDisclosure', 'escalatedAt'] },
          { columns: 1, fields: ['privateHrNote'] },
        ]},
      ],
    },
  }),
  ...auto('hral', 'AppointmentLetter', letterFields, {
    orderBy: ['-issueDate'],
    filters: [
      { id: 'mine',      name: 'Mine',                domain: [['employeeId', '=', '{me}']] },
      { id: 'pending',   name: 'Awaiting signature',  domain: [['state', '=', 'awaiting_signature']] },
      { id: 'accepted',  name: 'Accepted',            domain: [['state', '=', 'accepted']] },
      { id: 'declined',  name: 'Declined',            domain: [['state', '=', 'declined']] },
      { id: 'expiring',  name: 'Deadline soon',       domain: [['deadlineToAccept', '<=', '{today_plus_7}'], ['state', 'in', ['issued', 'awaiting_signature']]] },
    ],
    actions: ['appointment_letter_issue', 'appointment_letter_accept', 'appointment_letter_decline'],
    smartButtons: [
      { label: 'Document', icon: 'file-text', model: 'hr_documents', domain: [['id', '=', '{documentId}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['letterTitle', 'letterType', 'employeeId', 'annualCtc', 'targetJoiningDate'], header: 'letterTitle', subtitle: 'letterType' },
  }),
  ...auto('hrfnf', 'FullAndFinalStatement', fnfFields, {
    orderBy: ['-lastWorkingDate'],
    filters: [
      { id: 'draft',        name: 'Draft',           domain: [['state', '=', 'draft']] },
      { id: 'pending',      name: 'Pending approval',domain: [['state', '=', 'pending_approval']] },
      { id: 'pending_pay',  name: 'Pending payment', domain: [['state', '=', 'pending_payment']] },
      { id: 'paid',         name: 'Paid',            domain: [['state', '=', 'paid']] },
      { id: 'disputed',     name: 'Disputed',        domain: [['state', '=', 'disputed']] },
    ],
    actions: ['fnf_approve', 'fnf_settle'],
    smartButtons: [
      { label: 'Lines',     icon: 'list',          model: 'hr_full_and_final_lines',  domain: [['statementId', '=', '{id}']] },
      { label: 'Documents', icon: 'folder',        model: 'hr_documents',             domain: [['relatedTable', '=', 'hr_full_and_final_statements'], ['relatedId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'separationType', 'lastWorkingDate', 'netSettlement', 'settlementDueDate'], header: 'employeeId', subtitle: 'separationType' },
    formLayout: {
      header: [{ columns: 4, fields: ['code', 'employeeId', 'separationType', 'state'] }],
      tabs: [
        { name: 'Overview',  groups: [
          { columns: 4, fields: ['dateOfJoining', 'lastWorkingDate', 'relievingDate', 'settlementDueDate'] },
          { columns: 3, fields: ['serviceMonths', 'serviceYears', 'noticeStartDate'] },
        ]},
        { name: 'Computation', groups: [
          { columns: 4, fields: ['finalSalaryAmount', 'leaveEncashmentAmount', 'leaveEncashmentDays', 'gratuityAmount'] },
          { columns: 4, fields: ['noticePayAdjustment', 'arrearsAmount', 'advanceRecoveryAmount', 'loanOutstandingAmount'] },
          { columns: 3, fields: ['assetRecoveryAmount', 'trainingBondAmount', 'taxWithheld'] },
          { columns: 4, fields: ['payablesTotal', 'receivablesTotal', 'grossSettlement', 'netSettlement'] },
        ]},
        { name: 'Approval',  groups: [
          { columns: 3, fields: ['hrApprovedAt', 'financeApprovedAt', 'employeeAckAt'] },
          { columns: 1, fields: ['employeeAckSignatureUrl'] },
        ]},
        { name: 'Payout',    groups: [
          { columns: 3, fields: ['paymentMethod', 'payrollRunId', 'payslipId'] },
          { columns: 2, fields: ['bankTransferReference', 'settledAt'] },
        ]},
        { name: 'Letters',   groups: [
          { columns: 2, fields: ['relievingLetterId', 'experienceLetterId'] },
        ]},
        { name: 'Notes',     groups: [{ columns: 1, fields: ['privateNotes'] }] },
      ],
    },
  }),
  ...auto('hrfnfl', 'FullAndFinalLine', fnfLineFields, {
    orderBy: ['statementId', 'direction', 'sequence'],
  }),
]

export { allHrmsLifecycleViews as allViews }
