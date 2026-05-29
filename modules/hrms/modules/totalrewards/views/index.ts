/**
 * hrms.totalrewards views — per-employee total rewards statement
 * snapshot, pay equity check log (one per increment proposal), and
 * market benchmark library.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.totalrewards', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.totalrewards', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.totalrewards', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const statementFields: FieldMap = {
  employeeId:                    { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  companyId:                     { type: 'many2one', string: 'Company',          reference: 'companies' },
  asOfDate:                      { type: 'date',     string: 'As of' },
  currencyCode:                  { type: 'string',   string: 'Currency' },
  annualBaseSalary:              { type: 'decimal',  string: 'Annual base',           readonly: true },
  annualVariableTarget:          { type: 'decimal',  string: 'Variable target',       readonly: true },
  annualTotalCashTarget:         { type: 'decimal',  string: 'Total cash target',     readonly: true },
  last12mBonusActual:            { type: 'decimal',  string: 'Bonus (12m)',           readonly: true },
  last12mIncentiveActual:        { type: 'decimal',  string: 'Incentive (12m)',       readonly: true },
  last12mOvertimeActual:         { type: 'decimal',  string: 'Overtime (12m)',        readonly: true },
  last12mCommissionActual:       { type: 'decimal',  string: 'Commission (12m)',      readonly: true },
  last12mActualTotalCash:        { type: 'decimal',  string: 'Actual TC (12m)',       readonly: true },
  activeEquityGrants:            { type: 'integer',  string: 'Active grants',         readonly: true },
  equityVestedToDateValue:       { type: 'decimal',  string: 'Vested value',          readonly: true },
  equityUnvestedValue:           { type: 'decimal',  string: 'Unvested value',        readonly: true },
  equityTotalGrantValue:         { type: 'decimal',  string: 'Total grant value',     readonly: true },
  equityRefreshLastDate:         { type: 'date',     string: 'Last refresh' },
  benefitsAnnualValue:           { type: 'decimal',  string: 'Benefits (annual)' },
  perksAnnualValue:              { type: 'decimal',  string: 'Perks (annual)' },
  employerPensionContribution:   { type: 'decimal',  string: 'Employer pension' },
  employerHealthInsurance:       { type: 'decimal',  string: 'Employer health ins.' },
  employerPayrollTaxes:          { type: 'decimal',  string: 'Employer payroll taxes' },
  employerGratuityAccrued:       { type: 'decimal',  string: 'Gratuity accrued' },
  employerOtherStatutory:        { type: 'decimal',  string: 'Other statutory' },
  learningBudgetAnnual:          { type: 'decimal',  string: 'Learning budget' },
  wellbeingBudgetAnnual:         { type: 'decimal',  string: 'Wellbeing budget' },
  leaveValueAnnual:              { type: 'decimal',  string: 'Leave value' },
  loanSubsidyValueAnnual:        { type: 'decimal',  string: 'Loan subsidy' },
  recognitionValueAnnual:        { type: 'decimal',  string: 'Recognition value' },
  grandTotalAnnualValue:         { type: 'decimal',  string: 'Grand total',           readonly: true },
  employerCostAnnual:            { type: 'decimal',  string: 'Employer cost',         readonly: true },
  employeeNetTakeHomeMonthly:    { type: 'decimal',  string: 'Net take-home (m)',     readonly: true },
  bandComparatio:                { type: 'decimal',  string: 'Comparatio' },
  bandPenetration:                { type: 'decimal', string: 'Band penetration %' },
  marketP50Delta:                { type: 'decimal',  string: 'Market P50 Δ' },
  marketP75Delta:                { type: 'decimal',  string: 'Market P75 Δ' },
  payEquityCohortIndex:          { type: 'decimal',  string: 'Equity index' },
  sharedWithEmployeeAt:          { type: 'datetime', string: 'Shared at' },
  publishedStatementUrl:         { type: 'string',   string: 'Statement URL' },
  documentId:                    { type: 'many2one', string: 'Document',              reference: 'hr_documents' },
  isLatest:                      { type: 'boolean',  string: 'Latest?' },
  triggerReason:                 { type: 'string',   string: 'Trigger reason' },
}

const equityCheckFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  employeeId:                 { type: 'many2one', string: 'Employee',       reference: 'hr_employees' },
  triggerKind:                { type: 'enum',     string: 'Trigger' },
  proposalId:                 { type: 'many2one', string: 'Proposal',       reference: 'hr_increment_proposals' },
  cycleId:                    { type: 'many2one', string: 'Cycle',          reference: 'hr_increment_cycles' },
  asOfDate:                   { type: 'date',     string: 'As of' },
  cohortDescription:          { type: 'string',   string: 'Cohort' },
  cohortSize:                 { type: 'integer',  string: 'Cohort size' },
  cohortPayGradeId:           { type: 'many2one', string: 'Grade',          reference: 'hr_pay_grades' },
  cohortJobPositionId:        { type: 'many2one', string: 'Position',       reference: 'hr_job_positions' },
  cohortLocationLabel:        { type: 'string',   string: 'Location' },
  currentBase:                { type: 'decimal',  string: 'Current base' },
  proposedBase:               { type: 'decimal',  string: 'Proposed base' },
  cohortBaseP25:              { type: 'decimal',  string: 'Cohort P25' },
  cohortBaseP50:              { type: 'decimal',  string: 'Cohort P50' },
  cohortBaseP75:              { type: 'decimal',  string: 'Cohort P75' },
  cohortBaseMean:             { type: 'decimal',  string: 'Cohort mean' },
  currentPercentile:          { type: 'decimal',  string: 'Current %ile' },
  proposedPercentile:         { type: 'decimal',  string: 'Proposed %ile' },
  currentComparatio:          { type: 'decimal',  string: 'Current comparatio' },
  proposedComparatio:         { type: 'decimal',  string: 'Proposed comparatio' },
  genderGapPercent:           { type: 'decimal',  string: 'Gender gap %' },
  ethnicityGapPercent:        { type: 'decimal',  string: 'Ethnicity gap %' },
  tenureGapPercent:           { type: 'decimal',  string: 'Tenure gap %' },
  agGapPercent:               { type: 'decimal',  string: 'Age gap %' },
  widensExistingGap:          { type: 'boolean',  string: 'Widens gap?' },
  isOutlier:                  { type: 'boolean',  string: 'Outlier' },
  outlierDirection:           { type: 'enum',     string: 'Direction' },
  severity:                   { type: 'enum',     string: 'Severity' },
  explanation:                { type: 'text',     string: 'Explanation' },
  suggestedMinimumBase:       { type: 'decimal',  string: 'Suggested min' },
  suggestedMaximumBase:       { type: 'decimal',  string: 'Suggested max' },
  overriddenAt:               { type: 'datetime', string: 'Overridden at',  readonly: true },
  overriddenByEmployeeId:     { type: 'many2one', string: 'Overridden by',  reference: 'hr_employees' },
  overrideJustification:      { type: 'text',     string: 'Override justification' },
  state:                      { type: 'enum',     string: 'Status' },
}

const benchmarkFields: FieldMap = {
  code:                          { type: 'string',   string: 'Code' },
  name:                          { type: 'string',   string: 'Name' },
  sourceProvider:                { type: 'enum',     string: 'Source' },
  sourceSurvey:                  { type: 'string',   string: 'Survey' },
  sourceUrl:                     { type: 'string',   string: 'URL' },
  asOfDate:                      { type: 'date',     string: 'As of' },
  sampleSize:                    { type: 'integer',  string: 'N' },
  payGradeId:                    { type: 'many2one', string: 'Grade',          reference: 'hr_pay_grades' },
  jobPositionId:                 { type: 'many2one', string: 'Position',       reference: 'hr_job_positions' },
  jobFamily:                     { type: 'string',   string: 'Job family' },
  roleLevelLabel:                { type: 'string',   string: 'Level' },
  industry:                      { type: 'string',   string: 'Industry' },
  companySizeBucket:             { type: 'enum',     string: 'Company size' },
  countryCode:                   { type: 'string',   string: 'Country' },
  city:                          { type: 'string',   string: 'City' },
  locationLabel:                 { type: 'string',   string: 'Location' },
  currencyCode:                  { type: 'string',   string: 'Currency' },
  currencyId:                    { type: 'many2one', string: 'Currency',       reference: 'currencies' },
  baseP10:                       { type: 'decimal',  string: 'Base P10' },
  baseP25:                       { type: 'decimal',  string: 'Base P25' },
  baseP50:                       { type: 'decimal',  string: 'Base P50' },
  baseP75:                       { type: 'decimal',  string: 'Base P75' },
  baseP90:                       { type: 'decimal',  string: 'Base P90' },
  baseMean:                      { type: 'decimal',  string: 'Base mean' },
  totalCashP25:                  { type: 'decimal',  string: 'TC P25' },
  totalCashP50:                  { type: 'decimal',  string: 'TC P50' },
  totalCashP75:                  { type: 'decimal',  string: 'TC P75' },
  totalCompP50:                  { type: 'decimal',  string: 'Total comp P50' },
  totalCompP75:                  { type: 'decimal',  string: 'Total comp P75' },
  bonusTargetPercent:            { type: 'decimal',  string: 'Bonus target %' },
  equityPercentOfBaseP50:        { type: 'decimal',  string: 'Equity % of base P50' },
  annualMovementPercent:         { type: 'decimal',  string: 'Annual movement %' },
  confidenceLevel:               { type: 'enum',     string: 'Confidence' },
  notes:                         { type: 'text',     string: 'Notes' },
  isActive:                      { type: 'boolean',  string: 'Active' },
  expiresAt:                     { type: 'date',     string: 'Expires' },
}

export const allHrmsTotalRewardsViews = [
  ...auto('hrtrs', 'TotalRewardsStatement', statementFields, {
    orderBy: ['-asOfDate'],
    filters: [
      { id: 'mine',   name: 'My statements', domain: [['employeeId', '=', '{me}']] },
      { id: 'latest', name: 'Latest',        domain: [['isLatest', '=', true]] },
    ],
    kanban: { groupBy: 'isLatest', cardFields: ['employeeId', 'asOfDate', 'grandTotalAnnualValue', 'annualBaseSalary', 'last12mBonusActual'], header: 'employeeId', subtitle: 'asOfDate' },
    formLayout: {
      header: [{ columns: 4, fields: ['employeeId', 'asOfDate', 'currencyCode', 'grandTotalAnnualValue'] }],
      tabs: [
        { name: 'Cash',      groups: [
          { columns: 3, fields: ['annualBaseSalary', 'annualVariableTarget', 'annualTotalCashTarget'] },
          { columns: 4, fields: ['last12mBonusActual', 'last12mIncentiveActual', 'last12mOvertimeActual', 'last12mCommissionActual'] },
          { columns: 1, fields: ['last12mActualTotalCash'] },
        ]},
        { name: 'Equity',    groups: [
          { columns: 4, fields: ['activeEquityGrants', 'equityVestedToDateValue', 'equityUnvestedValue', 'equityTotalGrantValue'] },
          { columns: 1, fields: ['equityRefreshLastDate'] },
        ]},
        { name: 'Benefits + perks', groups: [
          { columns: 2, fields: ['benefitsAnnualValue', 'perksAnnualValue'] },
          { columns: 1, fields: ['benefitsBreakdown'] },
          { columns: 1, fields: ['perksBreakdown'] },
        ]},
        { name: 'Employer cost', groups: [
          { columns: 4, fields: ['employerPensionContribution', 'employerHealthInsurance', 'employerPayrollTaxes', 'employerGratuityAccrued'] },
          { columns: 1, fields: ['employerOtherStatutory'] },
        ]},
        { name: 'Growth + wellbeing', groups: [
          { columns: 3, fields: ['learningBudgetAnnual', 'wellbeingBudgetAnnual', 'leaveValueAnnual'] },
          { columns: 2, fields: ['loanSubsidyValueAnnual', 'recognitionValueAnnual'] },
        ]},
        { name: 'Market positioning', groups: [
          { columns: 4, fields: ['bandComparatio', 'bandPenetration', 'marketP50Delta', 'marketP75Delta'] },
          { columns: 1, fields: ['payEquityCohortIndex'] },
        ]},
        { name: 'Totals',   groups: [
          { columns: 3, fields: ['grandTotalAnnualValue', 'employerCostAnnual', 'employeeNetTakeHomeMonthly'] },
        ]},
        { name: 'Publish',  groups: [
          { columns: 3, fields: ['sharedWithEmployeeAt', 'publishedStatementUrl', 'documentId'] },
        ]},
      ],
    },
  }),
  ...auto('hrpec', 'PayEquityCheck', equityCheckFields, {
    orderBy: ['-asOfDate'],
    filters: [
      { id: 'flagged',   name: 'Flagged',    domain: [['severity', 'in', ['warning', 'flag', 'block']]] },
      { id: 'widens',    name: 'Widens gap', domain: [['widensExistingGap', '=', true]] },
      { id: 'overridden',name: 'Overridden', domain: [['state', '=', 'overridden']] },
      { id: 'blocked',   name: 'Blocked',    domain: [['state', '=', 'blocked']] },
    ],
    actions: ['pay_equity_check_override'],
    kanban: { groupBy: 'severity', cardFields: ['employeeId', 'proposedBase', 'currentBase', 'proposedComparatio', 'widensExistingGap'], header: 'employeeId', subtitle: 'severity' },
  }),
  ...auto('hrmb', 'MarketBenchmark', benchmarkFields, {
    orderBy: ['-asOfDate'],
    filters: [
      { id: 'active',  name: 'Active',         domain: [['isActive', '=', true]] },
      { id: 'recent',  name: 'Last 12 months', domain: [['asOfDate', '>=', '{today_minus_365}']] },
    ],
    kanban: { groupBy: 'sourceProvider', cardFields: ['name', 'jobFamily', 'countryCode', 'baseP50', 'asOfDate'], header: 'name', subtitle: 'sourceProvider' },
  }),
]

export { allHrmsTotalRewardsViews as allViews }
