/**
 * hrms.performance views — cycles, goals (with key-result hierarchy),
 * KPI catalog + assignments, appraisals (the centerpiece form),
 * 360 feedback.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.performance', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.performance', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.performance', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const cycleFields: FieldMap = {
  code:                    { type: 'string',   string: 'Code' },
  name:                    { type: 'string',   string: 'Name' },
  cycleType:               { type: 'enum',     string: 'Type' },
  startDate:               { type: 'date',     string: 'Start' },
  endDate:                 { type: 'date',     string: 'End' },
  goalSettingDeadline:     { type: 'date',     string: 'Goal-setting due' },
  midCycleCheckinDate:     { type: 'date',     string: 'Mid-cycle' },
  selfReviewDeadline:      { type: 'date',     string: 'Self-review due' },
  managerReviewDeadline:   { type: 'date',     string: 'Mgr-review due' },
  calibrationDate:         { type: 'date',     string: 'Calibration' },
  publishDate:             { type: 'date',     string: 'Publish' },
  companyId:               { type: 'many2one', string: 'Company',           reference: 'companies' },
  ownerId:                 { type: 'many2one', string: 'Cycle owner',       reference: 'hr_employees' },
  ratingScale:             { type: 'enum',     string: 'Rating scale' },
  forceRanking:            { type: 'boolean',  string: 'Force ranking' },
  allowSelfRating:         { type: 'boolean',  string: 'Self-rating' },
  requirePeerReview:       { type: 'boolean',  string: 'Peer reviews' },
  requireSkipLevelReview:  { type: 'boolean',  string: 'Skip-level' },
  require360:              { type: 'boolean',  string: '360° feedback' },
  weightGoals:             { type: 'decimal',  string: 'Goal weight %' },
  weightCompetencies:      { type: 'decimal',  string: 'Competency weight %' },
  weightValues:            { type: 'decimal',  string: 'Values weight %' },
  state:                   { type: 'enum',     string: 'Status' },
  appraisalCount:          { type: 'integer',  string: 'Appraisals',  readonly: true },
  completedCount:          { type: 'integer',  string: 'Completed',   readonly: true },
  description:             { type: 'text',     string: 'Description' },
  notes:                   { type: 'text',     string: 'Notes' },
}

const goalFields: FieldMap = {
  code:                { type: 'string',   string: 'Code' },
  title:               { type: 'string',   string: 'Title' },
  cycleId:             { type: 'many2one', string: 'Cycle',         reference: 'hr_performance_cycles' },
  employeeId:          { type: 'many2one', string: 'Employee',      reference: 'hr_employees' },
  departmentId:        { type: 'many2one', string: 'Department',    reference: 'hr_departments' },
  managerId:           { type: 'many2one', string: 'Manager',       reference: 'hr_employees' },
  keyResultOfId:       { type: 'many2one', string: 'Key result of', reference: 'hr_goals' },
  parentGoalId:        { type: 'many2one', string: 'Parent goal',   reference: 'hr_goals' },
  goalType:            { type: 'enum',     string: 'Type' },
  category:            { type: 'enum',     string: 'Category' },
  measurementType:     { type: 'enum',     string: 'Measurement' },
  weight:              { type: 'decimal',  string: 'Weight %' },
  priority:            { type: 'enum',     string: 'Priority' },
  startDate:           { type: 'date',     string: 'Start' },
  dueDate:             { type: 'date',     string: 'Due' },
  completedDate:       { type: 'date',     string: 'Completed' },
  targetValue:         { type: 'decimal',  string: 'Target' },
  currentValue:        { type: 'decimal',  string: 'Current' },
  baselineValue:       { type: 'decimal',  string: 'Baseline' },
  unitOfMeasure:       { type: 'string',   string: 'Unit' },
  currencyCode:        { type: 'string',   string: 'Currency' },
  progressPercent:     { type: 'decimal',  string: 'Progress %' },
  confidenceLevel:     { type: 'enum',     string: 'Confidence' },
  healthColor:         { type: 'enum',     string: 'Health' },
  selfRating:          { type: 'decimal',  string: 'Self rating' },
  managerRating:       { type: 'decimal',  string: 'Mgr rating' },
  finalRating:         { type: 'decimal',  string: 'Final rating' },
  finalScore:          { type: 'decimal',  string: 'Final score' },
  lastCheckInAt:       { type: 'datetime', string: 'Last check-in', readonly: true },
  lastCheckInNote:     { type: 'text',     string: 'Last note',     readonly: true },
  checkInCount:        { type: 'integer',  string: 'Check-ins',     readonly: true },
  visibility:          { type: 'enum',     string: 'Visibility' },
  state:               { type: 'enum',     string: 'Status' },
  description:         { type: 'text',     string: 'Description' },
  tags:                { type: 'tags',     string: 'Tags' },
}

const checkInFields: FieldMap = {
  goalId:          { type: 'many2one', string: 'Goal',        reference: 'hr_goals' },
  employeeId:      { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  checkInDate:     { type: 'date',     string: 'Date' },
  previousValue:   { type: 'decimal',  string: 'Previous' },
  currentValue:    { type: 'decimal',  string: 'Current' },
  progressPercent: { type: 'decimal',  string: 'Progress %' },
  confidenceLevel: { type: 'enum',     string: 'Confidence' },
  healthColor:     { type: 'enum',     string: 'Health' },
  summary:         { type: 'text',     string: 'Summary' },
  blockers:        { type: 'text',     string: 'Blockers' },
  nextSteps:       { type: 'text',     string: 'Next steps' },
  helpNeeded:      { type: 'text',     string: 'Help needed' },
  managerAckAt:    { type: 'datetime', string: 'Mgr ack at',  readonly: true },
  managerAckBy:    { type: 'many2one', string: 'Mgr ack by',  reference: 'hr_employees' },
  managerNote:     { type: 'text',     string: 'Mgr note' },
}

const kpiFields: FieldMap = {
  code:                 { type: 'string',   string: 'Code' },
  name:                 { type: 'string',   string: 'Name' },
  category:             { type: 'enum',     string: 'Category' },
  perspective:          { type: 'enum',     string: 'Perspective' },
  measurementType:      { type: 'enum',     string: 'Measurement' },
  direction:            { type: 'enum',     string: 'Direction' },
  unitOfMeasure:        { type: 'string',   string: 'Unit' },
  frequency:            { type: 'enum',     string: 'Frequency' },
  departmentId:         { type: 'many2one', string: 'Department',  reference: 'hr_departments' },
  jobPositionId:        { type: 'many2one', string: 'Position',    reference: 'hr_job_positions' },
  ownerId:              { type: 'many2one', string: 'Owner',       reference: 'hr_employees' },
  defaultTarget:        { type: 'decimal',  string: 'Default target' },
  defaultThresholdMin:  { type: 'decimal',  string: 'Min threshold' },
  defaultThresholdMax:  { type: 'decimal',  string: 'Max threshold' },
  weight:               { type: 'decimal',  string: 'Default weight' },
  isStrategic:          { type: 'boolean',  string: 'Strategic' },
  isActive:             { type: 'boolean',  string: 'Active' },
  formula:              { type: 'text',     string: 'Formula' },
  dataSource:           { type: 'string',   string: 'Data source' },
  description:          { type: 'text',     string: 'Description' },
  tags:                 { type: 'tags',     string: 'Tags' },
}

const employeeKpiFields: FieldMap = {
  kpiId:               { type: 'many2one', string: 'KPI',       reference: 'hr_kpis' },
  employeeId:          { type: 'many2one', string: 'Employee',  reference: 'hr_employees' },
  cycleId:             { type: 'many2one', string: 'Cycle',     reference: 'hr_performance_cycles' },
  managerId:           { type: 'many2one', string: 'Manager',   reference: 'hr_employees' },
  assignedDate:        { type: 'date',     string: 'Assigned' },
  targetValue:         { type: 'decimal',  string: 'Target' },
  thresholdMin:        { type: 'decimal',  string: 'Min' },
  thresholdMax:        { type: 'decimal',  string: 'Max' },
  weight:              { type: 'decimal',  string: 'Weight' },
  actualValue:         { type: 'decimal',  string: 'Actual' },
  achievementPercent:  { type: 'decimal',  string: 'Achievement %' },
  score:               { type: 'decimal',  string: 'Score' },
  rating:              { type: 'decimal',  string: 'Rating' },
  healthColor:         { type: 'enum',     string: 'Health' },
  lastMeasuredAt:      { type: 'datetime', string: 'Last measured' },
  measurementCount:    { type: 'integer',  string: 'Measurements', readonly: true },
  state:               { type: 'enum',     string: 'Status' },
  notes:               { type: 'text',     string: 'Notes' },
}

const appraisalFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  cycleId:                    { type: 'many2one', string: 'Cycle',           reference: 'hr_performance_cycles' },
  employeeId:                 { type: 'many2one', string: 'Employee',        reference: 'hr_employees' },
  managerId:                  { type: 'many2one', string: 'Manager',         reference: 'hr_employees' },
  skipManagerId:              { type: 'many2one', string: 'Skip manager',    reference: 'hr_employees' },
  hrBusinessPartnerId:        { type: 'many2one', string: 'HRBP',            reference: 'hr_employees' },
  departmentId:               { type: 'many2one', string: 'Department',      reference: 'hr_departments' },
  jobPositionId:              { type: 'many2one', string: 'Position',        reference: 'hr_job_positions' },
  reviewType:                 { type: 'enum',     string: 'Review type' },
  selfReviewSubmittedAt:      { type: 'datetime', string: 'Self submitted',  readonly: true },
  selfReviewSummary:          { type: 'text',     string: 'Self summary' },
  selfStrengths:              { type: 'text',     string: 'Self strengths' },
  selfImprovements:           { type: 'text',     string: 'Self improvements' },
  selfRating:                 { type: 'decimal',  string: 'Self rating' },
  managerReviewSubmittedAt:   { type: 'datetime', string: 'Mgr submitted',   readonly: true },
  managerReviewSummary:       { type: 'text',     string: 'Mgr summary' },
  managerStrengths:           { type: 'text',     string: 'Mgr strengths' },
  managerImprovements:        { type: 'text',     string: 'Mgr improvements' },
  managerRating:              { type: 'decimal',  string: 'Mgr rating' },
  skipReviewSubmittedAt:      { type: 'datetime', string: 'Skip submitted',  readonly: true },
  skipReviewSummary:          { type: 'text',     string: 'Skip summary' },
  skipRating:                 { type: 'decimal',  string: 'Skip rating' },
  calibrationNote:            { type: 'text',     string: 'Calibration note' },
  calibrationAdjustment:      { type: 'decimal',  string: 'Calibration adj.' },
  goalScore:                  { type: 'decimal',  string: 'Goal score' },
  kpiScore:                   { type: 'decimal',  string: 'KPI score' },
  competencyScore:            { type: 'decimal',  string: 'Competency score' },
  valuesScore:                { type: 'decimal',  string: 'Values score' },
  feedback360Score:           { type: 'decimal',  string: '360° score' },
  finalScore:                 { type: 'decimal',  string: 'Final score' },
  finalRating:                { type: 'decimal',  string: 'Final rating' },
  finalBucket:                { type: 'enum',     string: 'Bucket' },
  promotionRecommended:       { type: 'boolean',  string: 'Promotion?' },
  promotionToPositionId:      { type: 'many2one', string: 'Promote to',      reference: 'hr_job_positions' },
  incrementRecommended:       { type: 'boolean',  string: 'Increment?' },
  incrementPercent:           { type: 'decimal',  string: 'Increment %' },
  bonusRecommended:           { type: 'boolean',  string: 'Bonus?' },
  bonusAmount:                { type: 'decimal',  string: 'Bonus amount' },
  pipRecommended:             { type: 'boolean',  string: 'PIP?' },
  pipReason:                  { type: 'text',     string: 'PIP reason' },
  employeeAckAt:              { type: 'datetime', string: 'Acknowledged at', readonly: true },
  employeeAckNote:            { type: 'text',     string: 'Employee note' },
  sharedAt:                   { type: 'datetime', string: 'Shared at',       readonly: true },
  closedAt:                   { type: 'datetime', string: 'Closed at',       readonly: true },
  state:                      { type: 'enum',     string: 'Status' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const ratingFields: FieldMap = {
  appraisalId:    { type: 'many2one', string: 'Appraisal', reference: 'hr_appraisals' },
  dimension:      { type: 'enum',     string: 'Dimension' },
  code:           { type: 'string',   string: 'Code' },
  name:           { type: 'string',   string: 'Name' },
  weight:         { type: 'decimal',  string: 'Weight' },
  selfRating:     { type: 'decimal',  string: 'Self' },
  selfComment:    { type: 'text',     string: 'Self comment' },
  managerRating:  { type: 'decimal',  string: 'Manager' },
  managerComment: { type: 'text',     string: 'Mgr comment' },
  finalRating:    { type: 'decimal',  string: 'Final' },
  finalComment:   { type: 'text',     string: 'Final comment' },
  goalId:         { type: 'many2one', string: 'Goal',      reference: 'hr_goals' },
  kpiId:          { type: 'many2one', string: 'KPI',       reference: 'hr_kpis' },
  sequence:       { type: 'integer',  string: 'Sequence' },
  description:    { type: 'text',     string: 'Description' },
}

const feedbackFields: FieldMap = {
  appraisalId:            { type: 'many2one', string: 'Appraisal',    reference: 'hr_appraisals' },
  cycleId:                { type: 'many2one', string: 'Cycle',        reference: 'hr_performance_cycles' },
  subjectEmployeeId:      { type: 'many2one', string: 'Subject',      reference: 'hr_employees' },
  reviewerEmployeeId:     { type: 'many2one', string: 'Reviewer',     reference: 'hr_employees' },
  reviewerExternalEmail:  { type: 'string',   string: 'External email' },
  reviewerName:           { type: 'string',   string: 'Reviewer name' },
  relationship:           { type: 'enum',     string: 'Relationship' },
  requestedByEmployeeId:  { type: 'many2one', string: 'Requested by', reference: 'hr_employees' },
  requestedAt:            { type: 'datetime', string: 'Requested',    readonly: true },
  dueDate:                { type: 'date',     string: 'Due' },
  remindersSent:          { type: 'integer',  string: 'Reminders',    readonly: true },
  lastReminderAt:         { type: 'datetime', string: 'Last reminder', readonly: true },
  isAnonymous:            { type: 'boolean',  string: 'Anonymous' },
  isOptional:             { type: 'boolean',  string: 'Optional' },
  overallRating:          { type: 'decimal',  string: 'Overall' },
  strengths:              { type: 'text',     string: 'Strengths' },
  improvements:           { type: 'text',     string: 'Improvements' },
  keepDoing:              { type: 'text',     string: 'Keep doing' },
  startDoing:             { type: 'text',     string: 'Start doing' },
  stopDoing:              { type: 'text',     string: 'Stop doing' },
  submittedAt:            { type: 'datetime', string: 'Submitted',    readonly: true },
  sharedWithSubjectAt:    { type: 'datetime', string: 'Shared',       readonly: true },
  state:                  { type: 'enum',     string: 'Status' },
  privateHrNote:          { type: 'text',     string: 'HR note' },
}

export const allHrmsPerformanceViews = [
  ...auto('hrcycle', 'PerformanceCycle', cycleFields, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'open',        name: 'Open',         domain: [['state', 'in', ['goal_setting', 'in_progress', 'review', 'calibration']]] },
      { id: 'goal_set',    name: 'Goal setting', domain: [['state', '=', 'goal_setting']] },
      { id: 'review',      name: 'Review',       domain: [['state', '=', 'review']] },
      { id: 'closed',      name: 'Closed',       domain: [['state', '=', 'closed']] },
    ],
    actions: ['perf_cycle_open', 'perf_cycle_start_review', 'perf_cycle_close'],
    smartButtons: [
      { label: 'Appraisals', icon: 'clipboard-check', model: 'hr_appraisals', domain: [['cycleId', '=', '{id}']] },
      { label: 'Goals',      icon: 'target',          model: 'hr_goals',      domain: [['cycleId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'cycleType', 'startDate', 'endDate', 'appraisalCount'], header: 'name', subtitle: 'cycleType' },
  }),
  ...auto('hrgoal', 'Goal', goalFields, {
    orderBy: ['-dueDate'],
    filters: [
      { id: 'mine',     name: 'My goals',  domain: [['employeeId', '=', '{me}']] },
      { id: 'active',   name: 'Active',    domain: [['state', '=', 'active']] },
      { id: 'overdue',  name: 'Overdue',   domain: [['dueDate', '<', '{today}'], ['state', 'not in', ['achieved', 'cancelled', 'archived']]] },
      { id: 'achieved', name: 'Achieved',  domain: [['state', '=', 'achieved']] },
      { id: 'at_risk',  name: 'At risk',   domain: [['healthColor', '=', 'amber']] },
      { id: 'off_track',name: 'Off track', domain: [['healthColor', '=', 'red']] },
    ],
    actions: ['goal_submit', 'goal_approve', 'goal_mark_achieved', 'goal_cancel'],
    smartButtons: [
      { label: 'Check-ins',  icon: 'message-square', model: 'hr_goal_check_ins', domain: [['goalId', '=', '{id}']] },
      { label: 'Key results', icon: 'list-tree',     model: 'hr_goals',          domain: [['keyResultOfId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['title', 'employeeId', 'progressPercent', 'healthColor', 'dueDate'], header: 'title', subtitle: 'employeeId' },
    formLayout: {
      header: [{ columns: 4, fields: ['title', 'employeeId', 'cycleId', 'state'] }],
      tabs: [
        { name: 'Overview',     groups: [
          { columns: 2, fields: ['goalType', 'category', 'priority', 'weight'] },
          { columns: 2, fields: ['measurementType', 'unitOfMeasure', 'currencyCode', 'visibility'] },
          { columns: 1, fields: ['description'] },
        ]},
        { name: 'Targets',      groups: [
          { columns: 3, fields: ['baselineValue', 'targetValue', 'currentValue'] },
          { columns: 3, fields: ['startDate', 'dueDate', 'completedDate'] },
        ]},
        { name: 'Progress',     groups: [
          { columns: 3, fields: ['progressPercent', 'confidenceLevel', 'healthColor'] },
          { columns: 3, fields: ['checkInCount', 'lastCheckInAt', 'lastCheckInNote'] },
        ]},
        { name: 'Rating',       groups: [
          { columns: 3, fields: ['selfRating', 'managerRating', 'finalRating'] },
          { columns: 1, fields: ['finalScore'] },
        ]},
        { name: 'Hierarchy',    groups: [
          { columns: 2, fields: ['parentGoalId', 'keyResultOfId'] },
          { columns: 2, fields: ['managerId', 'departmentId'] },
        ]},
      ],
    },
  }),
  ...auto('hrgcheck', 'GoalCheckIn', checkInFields, {
    orderBy: ['-checkInDate'],
    kanban: { groupBy: 'confidenceLevel', cardFields: ['goalId', 'currentValue', 'progressPercent', 'summary'], header: 'goalId', subtitle: 'checkInDate' },
  }),
  ...auto('hrkpi', 'Kpi', kpiFields, {
    orderBy: ['category', 'code'],
    filters: [
      { id: 'strategic', name: 'Strategic', domain: [['isStrategic', '=', true]] },
      { id: 'active',    name: 'Active',    domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Assignments', icon: 'users', model: 'hr_employee_kpis', domain: [['kpiId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'category', cardFields: ['name', 'measurementType', 'frequency', 'defaultTarget'], header: 'name', subtitle: 'category' },
  }),
  ...auto('hrempkpi', 'EmployeeKpi', employeeKpiFields, {
    orderBy: ['employeeId', 'kpiId'],
    filters: [
      { id: 'mine',     name: 'My KPIs',  domain: [['employeeId', '=', '{me}']] },
      { id: 'active',   name: 'Active',   domain: [['state', '=', 'active']] },
      { id: 'at_risk',  name: 'At risk',  domain: [['healthColor', '=', 'amber']] },
      { id: 'missed',   name: 'Missed',   domain: [['state', '=', 'missed']] },
    ],
    kanban: { groupBy: 'healthColor', cardFields: ['kpiId', 'employeeId', 'targetValue', 'actualValue', 'achievementPercent'], header: 'kpiId', subtitle: 'employeeId' },
  }),
  ...auto('hrapp', 'Appraisal', appraisalFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',           name: 'Mine',           domain: [['employeeId', '=', '{me}']] },
      { id: 'team',           name: 'My team',        domain: [['managerId', '=', '{me}']] },
      { id: 'self_review',    name: 'Self-review',    domain: [['state', '=', 'self_review']] },
      { id: 'manager_review', name: 'Manager review', domain: [['state', '=', 'manager_review']] },
      { id: 'calibration',    name: 'Calibration',    domain: [['state', '=', 'calibration']] },
      { id: 'shared',         name: 'Shared',         domain: [['state', '=', 'shared']] },
      { id: 'closed',         name: 'Closed',         domain: [['state', '=', 'closed']] },
    ],
    actions: ['appraisal_start_self_review', 'appraisal_submit_self_review', 'appraisal_submit_manager_review', 'appraisal_share', 'appraisal_close'],
    smartButtons: [
      { label: 'Ratings',  icon: 'star',           model: 'hr_appraisal_ratings', domain: [['appraisalId', '=', '{id}']] },
      { label: '360° feedback', icon: 'message-circle', model: 'hr_feedback_360s', domain: [['appraisalId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'cycleId', 'finalRating', 'finalBucket', 'managerId'], header: 'employeeId', subtitle: 'cycleId' },
    formLayout: {
      header: [{ columns: 4, fields: ['employeeId', 'cycleId', 'reviewType', 'state'] }],
      tabs: [
        { name: 'Self review',    groups: [
          { columns: 1, fields: ['selfReviewSummary'] },
          { columns: 2, fields: ['selfStrengths', 'selfImprovements'] },
          { columns: 2, fields: ['selfRating', 'selfReviewSubmittedAt'] },
        ]},
        { name: 'Manager review', groups: [
          { columns: 1, fields: ['managerReviewSummary'] },
          { columns: 2, fields: ['managerStrengths', 'managerImprovements'] },
          { columns: 2, fields: ['managerRating', 'managerReviewSubmittedAt'] },
        ]},
        { name: 'Skip review',    groups: [
          { columns: 1, fields: ['skipReviewSummary'] },
          { columns: 2, fields: ['skipRating', 'skipReviewSubmittedAt'] },
        ]},
        { name: 'Scoring',        groups: [
          { columns: 4, fields: ['goalScore', 'kpiScore', 'competencyScore', 'valuesScore'] },
          { columns: 3, fields: ['feedback360Score', 'finalScore', 'finalRating'] },
          { columns: 2, fields: ['finalBucket', 'calibrationAdjustment'] },
          { columns: 1, fields: ['calibrationNote'] },
        ]},
        { name: 'Recommendations',groups: [
          { columns: 2, fields: ['promotionRecommended', 'promotionToPositionId'] },
          { columns: 2, fields: ['incrementRecommended', 'incrementPercent'] },
          { columns: 2, fields: ['bonusRecommended', 'bonusAmount'] },
          { columns: 1, fields: ['pipRecommended'] },
          { columns: 1, fields: ['pipReason'] },
        ]},
        { name: 'Outcome',        groups: [
          { columns: 3, fields: ['sharedAt', 'employeeAckAt', 'closedAt'] },
          { columns: 1, fields: ['employeeAckNote'] },
          { columns: 1, fields: ['privateNotes'] },
        ]},
      ],
    },
  }),
  ...auto('hrarat', 'AppraisalRating', ratingFields, {
    orderBy: ['appraisalId', 'dimension', 'sequence'],
  }),
  ...auto('hrfb', 'Feedback360', feedbackFields, {
    orderBy: ['-requestedAt'],
    filters: [
      { id: 'requested',   name: 'Requested',     domain: [['state', '=', 'requested']] },
      { id: 'in_progress', name: 'In progress',   domain: [['state', '=', 'in_progress']] },
      { id: 'submitted',   name: 'Submitted',     domain: [['state', '=', 'submitted']] },
      { id: 'about_me',    name: 'About me',      domain: [['subjectEmployeeId', '=', '{me}']] },
      { id: 'i_owe',       name: 'I owe',         domain: [['reviewerEmployeeId', '=', '{me}'], ['state', 'in', ['requested', 'in_progress']]] },
    ],
    actions: ['feedback360_submit', 'feedback360_decline'],
    kanban: { groupBy: 'state', cardFields: ['subjectEmployeeId', 'reviewerEmployeeId', 'relationship', 'dueDate'], header: 'subjectEmployeeId', subtitle: 'reviewerEmployeeId' },
  }),
  ...auto('hrpip', 'PerformanceImprovementPlan', {
    code:                           { type: 'string',   string: 'Code' },
    employeeId:                     { type: 'many2one', string: 'Employee',          reference: 'hr_employees' },
    managerEmployeeId:              { type: 'many2one', string: 'Manager',           reference: 'hr_employees' },
    skipManagerId:                  { type: 'many2one', string: 'Skip manager',      reference: 'hr_employees' },
    hrBusinessPartnerId:            { type: 'many2one', string: 'HRBP',              reference: 'hr_employees' },
    triggeringAppraisalId:          { type: 'many2one', string: 'Triggering appraisal', reference: 'hr_appraisals' },
    triggerKind:                    { type: 'enum',     string: 'Trigger kind' },
    triggeringIssue:                { type: 'text',     string: 'Triggering issue' },
    startDate:                      { type: 'date',     string: 'Start date' },
    endDate:                        { type: 'date',     string: 'End date' },
    durationWeeks:                  { type: 'integer',  string: 'Duration (wk)' },
    expectedOutcome:                { type: 'text',     string: 'Expected outcome' },
    successCriteria:                { type: 'text',     string: 'Success criteria' },
    failureConsequence:             { type: 'enum',     string: 'Failure consequence' },
    failureConsequenceDetail:       { type: 'text',     string: 'Consequence detail' },
    checkInFrequency:               { type: 'enum',     string: 'Check-in cadence' },
    nextCheckInDate:                { type: 'date',     string: 'Next check-in' },
    checkInsHeld:                   { type: 'integer',  string: 'Check-ins held',     readonly: true },
    checkInsMissed:                 { type: 'integer',  string: 'Check-ins missed',   readonly: true },
    supportProvided:                { type: 'text',     string: 'Support provided' },
    coachingProvided:               { type: 'boolean',  string: 'Coaching?' },
    coachEmployeeId:                { type: 'many2one', string: 'Coach',             reference: 'hr_employees' },
    trainingProvided:               { type: 'text',     string: 'Training provided' },
    mentorAssignedEmployeeId:       { type: 'many2one', string: 'Mentor',            reference: 'hr_employees' },
    midPointReviewDate:             { type: 'date',     string: 'Mid-point date' },
    midPointAssessment:             { type: 'text',     string: 'Mid-point assessment' },
    midPointTrend:                  { type: 'enum',     string: 'Mid-point trend' },
    finalReviewDate:                { type: 'date',     string: 'Final review date' },
    finalAssessment:                { type: 'text',     string: 'Final assessment' },
    finalOutcome:                   { type: 'enum',     string: 'Final outcome' },
    employeeAcknowledgedAt:         { type: 'datetime', string: 'Employee ack at',   readonly: true },
    employeeSignatureUrl:           { type: 'string',   string: 'Signature URL' },
    employeeRebuttal:               { type: 'text',     string: 'Employee rebuttal' },
    legalReviewedAt:                { type: 'datetime', string: 'Legal reviewed at', readonly: true },
    legalReviewerEmployeeId:        { type: 'many2one', string: 'Legal reviewer',    reference: 'hr_employees' },
    legalReviewNote:                { type: 'text',     string: 'Legal note' },
    documentId:                     { type: 'many2one', string: 'Document',          reference: 'hr_documents' },
    salaryFrozen:                   { type: 'boolean',  string: 'Salary frozen' },
    promotionEligibilityRestored:   { type: 'boolean',  string: 'Promotion restored' },
    bonusEligibility:               { type: 'enum',     string: 'Bonus eligibility' },
    state:                          { type: 'enum',     string: 'Status' },
    privateNotes:                   { type: 'text',     string: 'Private notes' },
  }, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'mine',         name: 'Mine',              domain: [['employeeId', '=', '{me}']] },
      { id: 'team',         name: 'My team',           domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'active',       name: 'Active',            domain: [['state', '=', 'active']] },
      { id: 'mid_review',   name: 'Mid-point review',  domain: [['state', '=', 'in_mid_review']] },
      { id: 'final_review', name: 'Final review',      domain: [['state', '=', 'in_final_review']] },
      { id: 'succeeded',    name: 'Succeeded',         domain: [['state', '=', 'succeeded']] },
      { id: 'failed',       name: 'Failed',            domain: [['state', '=', 'failed']] },
    ],
    actions: ['pip_activate', 'pip_mark_succeeded', 'pip_mark_failed'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'managerEmployeeId', 'startDate', 'endDate', 'triggerKind'], header: 'employeeId', subtitle: 'triggerKind' },
  }),
]

export { allHrmsPerformanceViews as allViews }
