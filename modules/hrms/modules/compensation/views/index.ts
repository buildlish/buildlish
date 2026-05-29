/**
 * hrms.compensation views — pay grades, salary bands, salary revision
 * history, increment cycle + per-employee proposals, bonuses, equity.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.compensation', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.compensation', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.compensation', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const gradeFields: FieldMap = {
  code:                 { type: 'string',   string: 'Code' },
  name:                 { type: 'string',   string: 'Name' },
  level:                { type: 'integer',  string: 'Level' },
  levelLabel:           { type: 'string',   string: 'Level label' },
  track:                { type: 'enum',     string: 'Track' },
  companyId:            { type: 'many2one', string: 'Company',     reference: 'companies' },
  isActive:             { type: 'boolean',  string: 'Active' },
  isEligibleForBonus:   { type: 'boolean',  string: 'Bonus eligible' },
  isEligibleForEquity:  { type: 'boolean',  string: 'Equity eligible' },
  isEligibleForOvertime:{ type: 'boolean',  string: 'OT eligible' },
  promotionFromGradeId: { type: 'many2one', string: 'Promote from', reference: 'hr_pay_grades' },
  sequence:             { type: 'integer',  string: 'Sequence' },
  description:          { type: 'text',     string: 'Description' },
}

const bandFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Name' },
  payGradeId:            { type: 'many2one', string: 'Grade',       reference: 'hr_pay_grades' },
  countryCode:           { type: 'string',   string: 'Country' },
  city:                  { type: 'string',   string: 'City' },
  locationLabel:         { type: 'string',   string: 'Location' },
  jobFamily:             { type: 'string',   string: 'Job family' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:            { type: 'many2one', string: 'Currency',    reference: 'currencies' },
  baseMin:               { type: 'decimal',  string: 'Base min' },
  baseMid:               { type: 'decimal',  string: 'Base mid' },
  baseMax:               { type: 'decimal',  string: 'Base max' },
  targetBonusPercent:    { type: 'decimal',  string: 'Bonus target %' },
  targetVariablePercent: { type: 'decimal',  string: 'Variable target %' },
  totalCashMin:          { type: 'decimal',  string: 'TC min' },
  totalCashMid:          { type: 'decimal',  string: 'TC mid' },
  totalCashMax:          { type: 'decimal',  string: 'TC max' },
  equityTarget:          { type: 'decimal',  string: 'Equity target' },
  equityType:            { type: 'enum',     string: 'Equity type' },
  effectiveFrom:         { type: 'date',     string: 'Effective from' },
  effectiveTo:           { type: 'date',     string: 'Effective to' },
  source:                { type: 'string',   string: 'Benchmark source' },
  isActive:              { type: 'boolean',  string: 'Active' },
  notes:                 { type: 'text',     string: 'Notes' },
}

const revisionFields: FieldMap = {
  code:                   { type: 'string',   string: 'Code' },
  employeeId:             { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  contractId:             { type: 'many2one', string: 'Contract',    reference: 'hr_employment_contracts' },
  cycleId:                { type: 'many2one', string: 'Cycle',       reference: 'hr_increment_cycles' },
  proposalId:             { type: 'many2one', string: 'Proposal',    reference: 'hr_increment_proposals' },
  effectiveDate:          { type: 'date',     string: 'Effective' },
  revisionType:           { type: 'enum',     string: 'Type' },
  reason:                 { type: 'string',   string: 'Reason' },
  previousBase:           { type: 'decimal',  string: 'Prev base' },
  newBase:                { type: 'decimal',  string: 'New base' },
  deltaBase:              { type: 'decimal',  string: 'Δ Base' },
  incrementPercent:       { type: 'decimal',  string: 'Increment %' },
  previousVariable:       { type: 'decimal',  string: 'Prev variable' },
  newVariable:            { type: 'decimal',  string: 'New variable' },
  variablePercent:        { type: 'decimal',  string: 'Variable %' },
  previousTotalCash:      { type: 'decimal',  string: 'Prev TC' },
  newTotalCash:           { type: 'decimal',  string: 'New TC' },
  currencyCode:           { type: 'string',   string: 'Currency' },
  currencyId:             { type: 'many2one', string: 'Currency',    reference: 'currencies' },
  payFrequency:           { type: 'enum',     string: 'Pay frequency' },
  previousPayGradeId:     { type: 'many2one', string: 'Prev grade',  reference: 'hr_pay_grades' },
  newPayGradeId:          { type: 'many2one', string: 'New grade',   reference: 'hr_pay_grades' },
  previousJobPositionId:  { type: 'many2one', string: 'Prev role',   reference: 'hr_job_positions' },
  newJobPositionId:       { type: 'many2one', string: 'New role',    reference: 'hr_job_positions' },
  bandComparatio:         { type: 'decimal',  string: 'Comparatio' },
  bandPenetration:        { type: 'decimal',  string: 'Penetration %' },
  approvedByEmployeeId:   { type: 'many2one', string: 'Approved by', reference: 'hr_employees' },
  approvedAt:             { type: 'datetime', string: 'Approved at', readonly: true },
  letterUrl:              { type: 'string',   string: 'Letter URL' },
  state:                  { type: 'enum',     string: 'Status' },
  notes:                  { type: 'text',     string: 'Notes' },
}

const incrementCycleFields: FieldMap = {
  code:                   { type: 'string',   string: 'Code' },
  name:                   { type: 'string',   string: 'Name' },
  cycleType:              { type: 'enum',     string: 'Type' },
  performanceCycleId:     { type: 'many2one', string: 'Perf cycle',  reference: 'hr_performance_cycles' },
  companyId:              { type: 'many2one', string: 'Company',     reference: 'companies' },
  ownerId:                { type: 'many2one', string: 'Owner',       reference: 'hr_employees' },
  proposalsDueDate:       { type: 'date',     string: 'Proposals due' },
  approvalsDueDate:       { type: 'date',     string: 'Approvals due' },
  communicationDate:      { type: 'date',     string: 'Communication' },
  effectiveDate:          { type: 'date',     string: 'Effective' },
  currencyCode:           { type: 'string',   string: 'Currency' },
  currencyId:             { type: 'many2one', string: 'Currency',    reference: 'currencies' },
  budgetTotal:            { type: 'decimal',  string: 'Budget' },
  budgetPercentOfPayroll: { type: 'decimal',  string: 'Budget % payroll' },
  bonusPool:              { type: 'decimal',  string: 'Bonus pool' },
  equityPool:             { type: 'decimal',  string: 'Equity pool' },
  capPercent:             { type: 'decimal',  string: 'Cap %' },
  floorPercent:           { type: 'decimal',  string: 'Floor %' },
  eligibilityRule:        { type: 'text',     string: 'Eligibility rule' },
  proposalCount:          { type: 'integer',  string: 'Proposals',   readonly: true },
  approvedCount:          { type: 'integer',  string: 'Approved',    readonly: true },
  proposedSpend:          { type: 'decimal',  string: 'Proposed',    readonly: true },
  approvedSpend:          { type: 'decimal',  string: 'Approved',    readonly: true },
  state:                  { type: 'enum',     string: 'Status' },
  description:            { type: 'text',     string: 'Description' },
  notes:                  { type: 'text',     string: 'Notes' },
}

const proposalFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  cycleId:                    { type: 'many2one', string: 'Cycle',         reference: 'hr_increment_cycles' },
  employeeId:                 { type: 'many2one', string: 'Employee',      reference: 'hr_employees' },
  managerId:                  { type: 'many2one', string: 'Manager',       reference: 'hr_employees' },
  skipManagerId:              { type: 'many2one', string: 'Skip manager',  reference: 'hr_employees' },
  departmentId:               { type: 'many2one', string: 'Department',    reference: 'hr_departments' },
  appraisalId:                { type: 'many2one', string: 'Appraisal',     reference: 'hr_appraisals' },
  performanceBucket:          { type: 'enum',     string: 'Bucket' },
  currentRating:              { type: 'decimal',  string: 'Rating' },
  currentBase:                { type: 'decimal',  string: 'Current base' },
  proposedBase:               { type: 'decimal',  string: 'Proposed base' },
  approvedBase:               { type: 'decimal',  string: 'Approved base' },
  incrementAmount:            { type: 'decimal',  string: 'Δ' },
  incrementPercent:           { type: 'decimal',  string: 'Δ %' },
  currentBonus:               { type: 'decimal',  string: 'Current bonus' },
  proposedBonus:              { type: 'decimal',  string: 'Proposed bonus' },
  approvedBonus:              { type: 'decimal',  string: 'Approved bonus' },
  bonusPercent:               { type: 'decimal',  string: 'Bonus %' },
  proposedEquity:             { type: 'decimal',  string: 'Proposed equity' },
  approvedEquity:             { type: 'decimal',  string: 'Approved equity' },
  equityType:                 { type: 'enum',     string: 'Equity type' },
  promotionRecommended:       { type: 'boolean',  string: 'Promotion?' },
  promotionToPositionId:      { type: 'many2one', string: 'Promote to',    reference: 'hr_job_positions' },
  promotionToGradeId:         { type: 'many2one', string: 'Promote grade', reference: 'hr_pay_grades' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  currentBandPenetration:     { type: 'decimal',  string: 'Current pen %' },
  proposedBandPenetration:    { type: 'decimal',  string: 'Proposed pen %' },
  bandComparatio:             { type: 'decimal',  string: 'Comparatio' },
  riskFlag:                   { type: 'enum',     string: 'Risk' },
  justification:              { type: 'text',     string: 'Justification' },
  managerSubmittedAt:         { type: 'datetime', string: 'Mgr submitted', readonly: true },
  skipManagerApprovedAt:      { type: 'datetime', string: 'Skip approved', readonly: true },
  hrApprovedAt:               { type: 'datetime', string: 'HR approved',   readonly: true },
  finalApprovedByEmployeeId:  { type: 'many2one', string: 'Final approver',reference: 'hr_employees' },
  communicatedAt:             { type: 'datetime', string: 'Communicated',  readonly: true },
  revisionId:                 { type: 'many2one', string: 'Revision',      reference: 'hr_salary_revisions' },
  state:                      { type: 'enum',     string: 'Status' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const bonusFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  employeeId:            { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  managerId:             { type: 'many2one', string: 'Manager',      reference: 'hr_employees' },
  cycleId:               { type: 'many2one', string: 'Cycle',        reference: 'hr_increment_cycles' },
  appraisalId:           { type: 'many2one', string: 'Appraisal',    reference: 'hr_appraisals' },
  bonusType:             { type: 'enum',     string: 'Type' },
  name:                  { type: 'string',   string: 'Name' },
  reason:                { type: 'text',     string: 'Reason' },
  targetAmount:          { type: 'decimal',  string: 'Target' },
  proposedAmount:        { type: 'decimal',  string: 'Proposed' },
  approvedAmount:        { type: 'decimal',  string: 'Approved' },
  paidAmount:            { type: 'decimal',  string: 'Paid' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:            { type: 'many2one', string: 'Currency',     reference: 'currencies' },
  achievementPercent:    { type: 'decimal',  string: 'Achievement %' },
  multiplier:            { type: 'decimal',  string: 'Multiplier' },
  awardedDate:           { type: 'date',     string: 'Awarded' },
  payoutDate:            { type: 'date',     string: 'Payout' },
  payrollRunId:          { type: 'many2one', string: 'Payroll run',  reference: 'hr_payroll_runs' },
  approvedByEmployeeId:  { type: 'many2one', string: 'Approved by',  reference: 'hr_employees' },
  approvedAt:            { type: 'datetime', string: 'Approved at',  readonly: true },
  clawbackEligible:      { type: 'boolean',  string: 'Clawback?' },
  clawbackUntil:         { type: 'date',     string: 'Clawback until' },
  clawbackTriggered:     { type: 'boolean',  string: 'Clawed back' },
  clawbackReason:        { type: 'string',   string: 'Clawback reason' },
  state:                 { type: 'enum',     string: 'Status' },
  privateNotes:          { type: 'text',     string: 'Private notes' },
}

const equityFields: FieldMap = {
  code:                            { type: 'string',   string: 'Code' },
  employeeId:                      { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  cycleId:                         { type: 'many2one', string: 'Cycle',      reference: 'hr_increment_cycles' },
  grantType:                       { type: 'enum',     string: 'Grant type' },
  grantReason:                     { type: 'enum',     string: 'Reason' },
  grantDate:                       { type: 'date',     string: 'Granted' },
  boardApprovalDate:               { type: 'date',     string: 'Board approval' },
  accelerationOnChangeOfControl:   { type: 'boolean',  string: 'Acceleration on CoC' },
  units:                           { type: 'decimal',  string: 'Units' },
  strikePrice:                     { type: 'decimal',  string: 'Strike' },
  fairMarketValue:                 { type: 'decimal',  string: 'FMV' },
  totalGrantValue:                 { type: 'decimal',  string: 'Grant value' },
  currencyCode:                    { type: 'string',   string: 'Currency' },
  vestingTotalMonths:              { type: 'integer',  string: 'Total months' },
  vestingCliffMonths:              { type: 'integer',  string: 'Cliff months' },
  vestingFrequency:                { type: 'enum',     string: 'Vesting freq' },
  vestingStartDate:                { type: 'date',     string: 'Vesting start' },
  vestingEndDate:                  { type: 'date',     string: 'Vesting end' },
  vestedUnits:                     { type: 'decimal',  string: 'Vested',     readonly: true },
  unvestedUnits:                   { type: 'decimal',  string: 'Unvested',   readonly: true },
  exercisedUnits:                  { type: 'decimal',  string: 'Exercised',  readonly: true },
  forfeitedUnits:                  { type: 'decimal',  string: 'Forfeited',  readonly: true },
  expirationDate:                  { type: 'date',     string: 'Expiration' },
  postTerminationExerciseDays:     { type: 'integer',  string: 'PTE days' },
  documentUrl:                     { type: 'string',   string: 'Document' },
  capTablePlanCode:                { type: 'string',   string: 'Plan code' },
  state:                           { type: 'enum',     string: 'Status' },
  privateNotes:                    { type: 'text',     string: 'Private notes' },
}

export const allHrmsCompensationViews = [
  ...auto('hrgrade', 'PayGrade', gradeFields, {
    orderBy: ['level', 'sequence'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Bands', icon: 'layers', model: 'hr_salary_bands', domain: [['payGradeId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'track', cardFields: ['code', 'name', 'level', 'levelLabel'], header: 'name', subtitle: 'levelLabel' },
  }),
  ...auto('hrband', 'SalaryBand', bandFields, {
    orderBy: ['payGradeId', 'countryCode'],
    filters: [
      { id: 'active',  name: 'Active',  domain: [['isActive', '=', true]] },
      { id: 'current', name: 'Current', domain: [['effectiveFrom', '<=', '{today}'], '|', ['effectiveTo', '>=', '{today}'], ['effectiveTo', '=', null]] },
    ],
  }),
  ...auto('hrrev', 'SalaryRevision', revisionFields, {
    orderBy: ['-effectiveDate'],
    filters: [
      { id: 'mine',     name: 'My history',  domain: [['employeeId', '=', '{me}']] },
      { id: 'pending',  name: 'Pending',     domain: [['state', '=', 'pending_approval']] },
      { id: 'effective',name: 'Effective',   domain: [['state', '=', 'effective']] },
      { id: 'this_year',name: 'This year',   domain: [['effectiveDate', '>=', '{year_start}']] },
    ],
    actions: ['salary_revision_approve', 'salary_revision_mark_effective'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'revisionType', 'effectiveDate', 'newBase', 'incrementPercent'], header: 'employeeId', subtitle: 'revisionType' },
  }),
  ...auto('hricyc', 'IncrementCycle', incrementCycleFields, {
    orderBy: ['-effectiveDate'],
    filters: [
      { id: 'open',     name: 'Open',     domain: [['state', 'in', ['open_for_proposals', 'in_approval']]] },
      { id: 'closed',   name: 'Closed',   domain: [['state', '=', 'closed']] },
    ],
    actions: ['increment_cycle_open', 'increment_cycle_close'],
    smartButtons: [
      { label: 'Proposals', icon: 'sliders', model: 'hr_increment_proposals', domain: [['cycleId', '=', '{id}']] },
      { label: 'Revisions', icon: 'history', model: 'hr_salary_revisions',    domain: [['cycleId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'cycleType', 'effectiveDate', 'budgetTotal', 'approvedSpend'], header: 'name', subtitle: 'cycleType' },
  }),
  ...auto('hripro', 'IncrementProposal', proposalFields, {
    orderBy: ['cycleId', 'managerId', 'employeeId'],
    filters: [
      { id: 'team',     name: 'My team',     domain: [['managerId', '=', '{me}']] },
      { id: 'submitted',name: 'Submitted',   domain: [['state', '=', 'submitted']] },
      { id: 'approved', name: 'Approved',    domain: [['state', '=', 'hr_approved']] },
      { id: 'risky',    name: 'Risk flagged',domain: [['riskFlag', '!=', 'none']] },
    ],
    actions: ['increment_proposal_submit', 'increment_proposal_approve', 'increment_proposal_reject'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'performanceBucket', 'currentBase', 'proposedBase', 'incrementPercent'], header: 'employeeId', subtitle: 'performanceBucket' },
  }),
  ...auto('hrbon', 'Bonus', bonusFields, {
    orderBy: ['-awardedDate'],
    filters: [
      { id: 'pending', name: 'Pending', domain: [['state', '=', 'pending_approval']] },
      { id: 'paid',    name: 'Paid',    domain: [['state', '=', 'paid']] },
      { id: 'this_year', name: 'This year', domain: [['awardedDate', '>=', '{year_start}']] },
    ],
    actions: ['bonus_approve', 'bonus_mark_paid'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'bonusType', 'approvedAmount', 'currencyCode', 'payoutDate'], header: 'employeeId', subtitle: 'bonusType' },
  }),
  ...auto('hreq', 'EquityGrant', equityFields, {
    orderBy: ['-grantDate'],
    filters: [
      { id: 'vesting', name: 'Vesting', domain: [['state', '=', 'vesting']] },
      { id: 'granted', name: 'Granted', domain: [['state', '=', 'granted']] },
      { id: 'mine',    name: 'Mine',    domain: [['employeeId', '=', '{me}']] },
    ],
    actions: ['equity_grant_grant', 'equity_grant_forfeit'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'grantType', 'units', 'totalGrantValue', 'grantDate'], header: 'employeeId', subtitle: 'grantType' },
  }),
]

export { allHrmsCompensationViews as allViews }
