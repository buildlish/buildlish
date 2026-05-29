/**
 * hrms.retention views — risk signal catalog, per-employee retention
 * score (kanban grouped by band), retention alerts (the manager's
 * inbox), stay interviews, retention driver analytics.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.retention', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.retention', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.retention', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const signalFields: FieldMap = {
  code:                    { type: 'string',  string: 'Code' },
  name:                    { type: 'string',  string: 'Name' },
  signalCategory:          { type: 'enum',    string: 'Category' },
  signalKind:              { type: 'enum',    string: 'Kind' },
  thresholdValue:          { type: 'decimal', string: 'Threshold' },
  thresholdUnit:           { type: 'string',  string: 'Unit' },
  windowDays:              { type: 'integer', string: 'Window (days)' },
  aggregation:             { type: 'enum',    string: 'Aggregation' },
  sourceTable:             { type: 'string',  string: 'Source table' },
  sourceField:             { type: 'string',  string: 'Source field' },
  weight:                  { type: 'decimal', string: 'Weight' },
  severity:                { type: 'enum',    string: 'Severity' },
  expiresAfterDays:        { type: 'integer', string: 'Expires (days)' },
  cooldownDays:            { type: 'integer', string: 'Cooldown (days)' },
  appliesToAllEmployees:   { type: 'boolean', string: 'All employees' },
  eligibilityRule:         { type: 'text',    string: 'Eligibility rule' },
  isLeading:               { type: 'boolean', string: 'Leading indicator' },
  isProtected:             { type: 'boolean', string: 'Protected' },
  showToManager:           { type: 'boolean', string: 'Show to manager' },
  showToEmployee:          { type: 'boolean', string: 'Show to employee' },
  notifyOnTrigger:         { type: 'boolean', string: 'Notify on trigger' },
  icon:                    { type: 'string',  string: 'Icon' },
  color:                   { type: 'color',   string: 'Color' },
  sequence:                { type: 'integer', string: 'Sequence' },
  isActive:                { type: 'boolean', string: 'Active' },
  version:                 { type: 'integer', string: 'Version' },
  description:             { type: 'text',    string: 'Description' },
  explanationTemplate:     { type: 'text',    string: 'Explanation template' },
}

const scoreFields: FieldMap = {
  employeeId:                  { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  managerEmployeeId:           { type: 'many2one', string: 'Manager',      reference: 'hr_employees' },
  departmentId:                { type: 'many2one', string: 'Department',   reference: 'hr_departments' },
  companyId:                   { type: 'many2one', string: 'Company',      reference: 'companies' },
  asOfDate:                    { type: 'date',     string: 'As of' },
  overallScore:                { type: 'decimal',  string: 'Score',        readonly: true },
  band:                        { type: 'enum',     string: 'Band',         readonly: true },
  bandPrevious:                { type: 'enum',     string: 'Prev band',    readonly: true },
  trendDelta:                  { type: 'decimal',  string: 'Δ',            readonly: true },
  trendDirection:              { type: 'enum',     string: 'Trend' },
  triggeredSignalCount:        { type: 'integer',  string: 'Signals',      readonly: true },
  compensationScore:           { type: 'decimal',  string: 'Comp' },
  engagementScore:             { type: 'decimal',  string: 'Engagement' },
  performanceScore:            { type: 'decimal',  string: 'Performance' },
  managerScore:                { type: 'decimal',  string: 'Manager' },
  careerGrowthScore:           { type: 'decimal',  string: 'Career growth' },
  wellbeingScore:              { type: 'decimal',  string: 'Wellbeing' },
  recognitionScore:            { type: 'decimal',  string: 'Recognition' },
  tenureFitScore:              { type: 'decimal',  string: 'Tenure fit' },
  selfReportedFlightRisk:      { type: 'enum',     string: 'Self risk' },
  managerReportedFlightRisk:   { type: 'enum',     string: 'Mgr risk' },
  isHipo:                      { type: 'boolean',  string: 'HiPo' },
  isCriticalSkillHolder:       { type: 'boolean',  string: 'Critical skill' },
  isLeadershipReady:           { type: 'boolean',  string: 'Leadership ready' },
  regrettableLossExpected:     { type: 'boolean',  string: 'Regrettable loss?' },
  successionExposureLevel:     { type: 'enum',     string: 'Succession exposure' },
  triggerReason:               { type: 'string',   string: 'Trigger reason' },
  computationVersion:          { type: 'string',   string: 'Version' },
  isLatest:                    { type: 'boolean',  string: 'Latest?' },
}

const alertFields: FieldMap = {
  code:                          { type: 'string',   string: 'Code' },
  employeeId:                    { type: 'many2one', string: 'Employee',       reference: 'hr_employees' },
  managerEmployeeId:             { type: 'many2one', string: 'Manager',        reference: 'hr_employees' },
  hrBusinessPartnerId:           { type: 'many2one', string: 'HRBP',           reference: 'hr_employees' },
  departmentId:                  { type: 'many2one', string: 'Department',     reference: 'hr_departments' },
  scoreId:                       { type: 'many2one', string: 'Score',          reference: 'hr_employee_retention_scores' },
  alertKind:                     { type: 'enum',     string: 'Kind' },
  currentBand:                   { type: 'string',   string: 'Current band' },
  previousBand:                  { type: 'string',   string: 'Previous band' },
  currentScore:                  { type: 'decimal',  string: 'Score' },
  triggerReason:                 { type: 'string',   string: 'Trigger' },
  severity:                      { type: 'enum',     string: 'Severity' },
  recommendedConversationOwner:  { type: 'enum',     string: 'Owner' },
  acknowledgedAt:                { type: 'datetime', string: 'Acknowledged at', readonly: true },
  acknowledgedByEmployeeId:      { type: 'many2one', string: 'Acknowledged by', reference: 'hr_employees' },
  interventionTaken:             { type: 'text',     string: 'Intervention' },
  interventionKind:              { type: 'enum',     string: 'Intervention kind' },
  interventionAt:                { type: 'datetime', string: 'Intervention at',  readonly: true },
  outcomeKnown:                  { type: 'boolean',  string: 'Outcome known' },
  outcomeKind:                   { type: 'enum',     string: 'Outcome' },
  outcomeAt:                     { type: 'datetime', string: 'Outcome at',       readonly: true },
  outcomeNote:                   { type: 'text',     string: 'Outcome note' },
  stayInterviewId:               { type: 'many2one', string: 'Stay interview',   reference: 'hr_stay_interviews' },
  careerConversationId:          { type: 'many2one', string: 'Career conv',      reference: 'hr_career_conversations' },
  bonusId:                       { type: 'many2one', string: 'Bonus',            reference: 'hr_bonuses' },
  salaryRevisionId:              { type: 'many2one', string: 'Revision',         reference: 'hr_salary_revisions' },
  snoozedUntil:                  { type: 'datetime', string: 'Snoozed until' },
  snoozedReason:                 { type: 'string',   string: 'Snooze reason' },
  state:                         { type: 'enum',     string: 'Status' },
  privateNotes:                  { type: 'text',     string: 'Private notes' },
}

const stayFields: FieldMap = {
  code:                          { type: 'string',   string: 'Code' },
  employeeId:                    { type: 'many2one', string: 'Employee',       reference: 'hr_employees' },
  managerEmployeeId:             { type: 'many2one', string: 'Manager',        reference: 'hr_employees' },
  hrBusinessPartnerId:           { type: 'many2one', string: 'HRBP',           reference: 'hr_employees' },
  skipManagerId:                 { type: 'many2one', string: 'Skip',           reference: 'hr_employees' },
  interviewKind:                 { type: 'enum',     string: 'Kind' },
  triggerAlertId:                { type: 'many2one', string: 'Trigger alert',  reference: 'hr_retention_alerts' },
  scheduledAt:                   { type: 'datetime', string: 'Scheduled' },
  conductedAt:                   { type: 'datetime', string: 'Conducted at',   readonly: true },
  durationMinutes:               { type: 'integer',  string: 'Duration (m)' },
  conductedBy:                   { type: 'enum',     string: 'Conducted by' },
  whatYouLookForwardTo:          { type: 'text',     string: 'Look forward to' },
  whatYouAreLearning:            { type: 'text',     string: 'Learning' },
  whyYouStay:                    { type: 'text',     string: 'Why you stay' },
  whatWouldMakeJobBetter:        { type: 'text',     string: 'Better job' },
  underusedTalents:              { type: 'text',     string: 'Underused talents' },
  whatToKeepYou:                 { type: 'text',     string: 'What keeps you' },
  lastConsideredLeaving:         { type: 'text',     string: 'Last considered leaving' },
  lastConsideredLeavingDaysAgo:  { type: 'integer',  string: 'Days ago' },
  biggestFrustration:            { type: 'text',     string: 'Biggest frustration' },
  proudOfMost:                   { type: 'text',     string: 'Proud of most' },
  feelingValuedScore:            { type: 'integer',  string: 'Feeling valued' },
  feelingSupportedScore:         { type: 'integer',  string: 'Feeling supported' },
  feelingChallengedScore:        { type: 'integer',  string: 'Feeling challenged' },
  feelingHeardScore:             { type: 'integer',  string: 'Feeling heard' },
  feelingGrowingScore:           { type: 'integer',  string: 'Feeling growing' },
  overallSatisfactionScore:      { type: 'integer',  string: 'Overall satisfaction' },
  selfReportedFlightRisk:        { type: 'enum',     string: 'Flight risk' },
  employeeRecommendsCompany:     { type: 'boolean',  string: 'Recommends co.' },
  employeeWouldRehireSelf:       { type: 'boolean',  string: 'Would rehire self' },
  followUpDueDate:               { type: 'date',     string: 'Follow-up due' },
  sharedWithEmployeeAt:          { type: 'datetime', string: 'Shared (emp)' },
  sharedWithHrAt:                { type: 'datetime', string: 'Shared (HR)' },
  isConfidential:                { type: 'boolean',  string: 'Confidential' },
  state:                         { type: 'enum',     string: 'Status' },
  nextInterviewDueDate:          { type: 'date',     string: 'Next due' },
  privateHrNotes:                { type: 'text',     string: 'HR private note' },
}

const driverFields: FieldMap = {
  cohortKind:                       { type: 'enum',     string: 'Cohort kind' },
  cohortKey:                        { type: 'string',   string: 'Cohort key' },
  cohortLabel:                      { type: 'string',   string: 'Cohort label' },
  companyId:                        { type: 'many2one', string: 'Company',          reference: 'companies' },
  departmentId:                     { type: 'many2one', string: 'Department',       reference: 'hr_departments' },
  driverCategory:                   { type: 'enum',     string: 'Driver category' },
  driverCode:                       { type: 'string',   string: 'Driver code' },
  driverLabel:                      { type: 'string',   string: 'Driver' },
  periodStart:                      { type: 'date',     string: 'Period start' },
  periodEnd:                        { type: 'date',     string: 'Period end' },
  sampleSize:                       { type: 'integer',  string: 'N' },
  stayInterviewMentionCount:        { type: 'integer',  string: 'Stay mentions' },
  exitInterviewMentionCount:        { type: 'integer',  string: 'Exit mentions' },
  engagementContributionScore:      { type: 'decimal',  string: 'Engagement contribution' },
  impactOnRetention:                { type: 'decimal',  string: 'Retention impact' },
  importanceRank:                   { type: 'integer',  string: 'Rank' },
  sentimentScore:                   { type: 'decimal',  string: 'Sentiment' },
  trendDelta:                       { type: 'decimal',  string: 'Trend Δ' },
  voluntaryTurnoverInCohort:        { type: 'decimal',  string: 'Voluntary turnover %' },
  regrettableLossInCohort:          { type: 'decimal',  string: 'Regrettable loss %' },
  firstYearRetentionInCohort:       { type: 'decimal',  string: 'First-year retention %' },
  tenureMedianMonths:               { type: 'decimal',  string: 'Median tenure (m)' },
  correlationToEnpsScore:           { type: 'decimal',  string: 'eNPS correlation' },
  isLatest:                         { type: 'boolean',  string: 'Latest?' },
  computedAt:                       { type: 'datetime', string: 'Computed at' },
}

export const allHrmsRetentionViews = [
  ...auto('hrrs',  'RetentionRiskSignal', signalFields, {
    orderBy: ['signalCategory', 'sequence'],
    filters: [
      { id: 'active',     name: 'Active',          domain: [['isActive', '=', true]] },
      { id: 'leading',    name: 'Leading',         domain: [['isLeading', '=', true]] },
      { id: 'comp',       name: 'Compensation',    domain: [['signalCategory', '=', 'compensation']] },
      { id: 'engagement', name: 'Engagement',      domain: [['signalCategory', '=', 'engagement']] },
    ],
    kanban: { groupBy: 'signalCategory', cardFields: ['name', 'signalKind', 'severity', 'weight'], header: 'name', subtitle: 'signalKind' },
  }),
  ...auto('hrers', 'EmployeeRetentionScore', scoreFields, {
    orderBy: ['-asOfDate'],
    filters: [
      { id: 'mine',           name: 'Mine',                domain: [['employeeId', '=', '{me}']] },
      { id: 'team',           name: 'My team',             domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'latest',         name: 'Latest',              domain: [['isLatest', '=', true]] },
      { id: 'imminent',       name: 'Imminent risk',       domain: [['band', '=', 'imminent_risk']] },
      { id: 'high',           name: 'High risk',           domain: [['band', '=', 'high_risk']] },
      { id: 'regrettable',    name: 'Regrettable loss',    domain: [['regrettableLossExpected', '=', true]] },
      { id: 'hipo_at_risk',   name: 'HiPo at risk',        domain: [['isHipo', '=', true], ['band', 'in', ['high_risk', 'imminent_risk']]] },
      { id: 'critical_at_risk', name: 'Critical skill at risk', domain: [['isCriticalSkillHolder', '=', true], ['band', 'in', ['high_risk', 'imminent_risk']]] },
    ],
    smartButtons: [
      { label: 'Alerts',        icon: 'bell',         model: 'hr_retention_alerts',  domain: [['employeeId', '=', '{employeeId}']] },
      { label: 'Stay interview',icon: 'message-circle', model: 'hr_stay_interviews', domain: [['employeeId', '=', '{employeeId}']] },
    ],
    kanban: { groupBy: 'band', cardFields: ['employeeId', 'overallScore', 'trendDelta', 'triggeredSignalCount', 'regrettableLossExpected'], header: 'employeeId', subtitle: 'band' },
  }),
  ...auto('hrra',  'RetentionAlert', alertFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'open',           name: 'Open',             domain: [['state', '=', 'open']] },
      { id: 'mine',           name: 'My team',          domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'critical',       name: 'Critical',         domain: [['severity', '=', 'critical']] },
      { id: 'hipo',           name: 'HiPo alerts',      domain: [['alertKind', '=', 'hipo_at_risk']] },
      { id: 'imminent',       name: 'Imminent',         domain: [['alertKind', '=', 'imminent_risk_entered']] },
      { id: 'regrettable',    name: 'Regrettable loss', domain: [['alertKind', '=', 'regrettable_loss_predicted']] },
      { id: 'intervened',     name: 'Intervened',       domain: [['state', '=', 'intervened']] },
      { id: 'resolved',       name: 'Resolved',         domain: [['state', '=', 'resolved']] },
    ],
    actions: ['retention_alert_acknowledge', 'retention_alert_record_intervention', 'retention_alert_resolve', 'retention_alert_dismiss'],
    smartButtons: [
      { label: 'Score history', icon: 'history',         model: 'hr_employee_retention_scores', domain: [['employeeId', '=', '{employeeId}']] },
      { label: 'Career conv',   icon: 'compass',         model: 'hr_career_conversations',     domain: [['employeeId', '=', '{employeeId}']] },
      { label: 'Stay interview',icon: 'message-circle',  model: 'hr_stay_interviews',          domain: [['employeeId', '=', '{employeeId}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'alertKind', 'severity', 'currentBand', 'triggerReason'], header: 'employeeId', subtitle: 'alertKind' },
    formLayout: {
      header: [{ columns: 5, fields: ['employeeId', 'alertKind', 'severity', 'currentBand', 'state'] }],
      tabs: [
        { name: 'Trigger',     groups: [
          { columns: 3, fields: ['currentScore', 'previousBand', 'recommendedConversationOwner'] },
          { columns: 1, fields: ['triggerReason'] },
          { columns: 1, fields: ['suggestedActions'] },
          { columns: 1, fields: ['suggestedRetentionLevers'] },
        ]},
        { name: 'Intervention',groups: [
          { columns: 3, fields: ['acknowledgedAt', 'acknowledgedByEmployeeId', 'interventionKind'] },
          { columns: 1, fields: ['interventionTaken'] },
          { columns: 3, fields: ['stayInterviewId', 'careerConversationId', 'bonusId'] },
          { columns: 1, fields: ['salaryRevisionId'] },
        ]},
        { name: 'Outcome',     groups: [
          { columns: 3, fields: ['outcomeKnown', 'outcomeKind', 'outcomeAt'] },
          { columns: 1, fields: ['outcomeNote'] },
        ]},
        { name: 'Snooze / notes', groups: [
          { columns: 2, fields: ['snoozedUntil', 'snoozedReason'] },
          { columns: 1, fields: ['privateNotes'] },
        ]},
      ],
    },
  }),
  ...auto('hrsi',  'StayInterview', stayFields, {
    orderBy: ['-scheduledAt'],
    filters: [
      { id: 'mine',          name: 'Mine',              domain: [['employeeId', '=', '{me}']] },
      { id: 'team',          name: 'My team',           domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'scheduled',     name: 'Scheduled',         domain: [['state', '=', 'scheduled']] },
      { id: 'conducted',     name: 'Conducted',         domain: [['state', '=', 'conducted']] },
      { id: 'high_risk',     name: 'High flight risk',  domain: [['selfReportedFlightRisk', 'in', ['high', 'imminent']]] },
      { id: 'overdue',       name: 'Overdue',           domain: [['nextInterviewDueDate', '<', '{today}']] },
    ],
    actions: ['stay_interview_mark_conducted'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'scheduledAt', 'interviewKind', 'selfReportedFlightRisk', 'overallSatisfactionScore'], header: 'employeeId', subtitle: 'interviewKind' },
    formLayout: {
      header: [{ columns: 5, fields: ['employeeId', 'scheduledAt', 'interviewKind', 'selfReportedFlightRisk', 'state'] }],
      tabs: [
        { name: 'Open-ended',  groups: [
          { columns: 1, fields: ['whatYouLookForwardTo'] },
          { columns: 1, fields: ['whatYouAreLearning'] },
          { columns: 1, fields: ['whyYouStay'] },
          { columns: 1, fields: ['whatWouldMakeJobBetter'] },
          { columns: 1, fields: ['underusedTalents'] },
          { columns: 1, fields: ['whatToKeepYou'] },
          { columns: 2, fields: ['lastConsideredLeaving', 'lastConsideredLeavingDaysAgo'] },
          { columns: 1, fields: ['biggestFrustration'] },
          { columns: 1, fields: ['proudOfMost'] },
        ]},
        { name: 'Scored',      groups: [
          { columns: 5, fields: ['feelingValuedScore', 'feelingSupportedScore', 'feelingChallengedScore', 'feelingHeardScore', 'feelingGrowingScore'] },
          { columns: 3, fields: ['overallSatisfactionScore', 'employeeRecommendsCompany', 'employeeWouldRehireSelf'] },
        ]},
        { name: 'Actions',     groups: [
          { columns: 1, fields: ['actionsRequested'] },
          { columns: 1, fields: ['actionsCommitted'] },
          { columns: 2, fields: ['actionsCommittedBy', 'followUpDueDate'] },
        ]},
        { name: 'Privacy',     groups: [
          { columns: 3, fields: ['isConfidential', 'sharedWithEmployeeAt', 'sharedWithHrAt'] },
          { columns: 1, fields: ['privateHrNotes'] },
        ]},
      ],
    },
  }),
  ...auto('hrrd',  'RetentionDriver', driverFields, {
    orderBy: ['-impactOnRetention'],
    filters: [
      { id: 'latest',  name: 'Latest', domain: [['isLatest', '=', true]] },
      { id: 'top',     name: 'Top 10', domain: [['importanceRank', '<=', 10]] },
    ],
  }),
]

export { allHrmsRetentionViews as allViews }
