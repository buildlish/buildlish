/**
 * hrms.checkins views — check-in templates, 1:1s (centerpiece kanban
 * with split private notes), 1:1 notes/action items, weekly check-ins
 * (mood + workload + priorities), high-fives, development goals
 * (separate from delivery goals), career conversations.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.checkins', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.checkins', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.checkins', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const templateFields: FieldMap = {
  code:                     { type: 'string',  string: 'Code' },
  name:                     { type: 'string',  string: 'Name' },
  templateKind:             { type: 'enum',    string: 'Kind' },
  cadence:                  { type: 'enum',    string: 'Cadence' },
  estimatedMinutes:         { type: 'integer', string: 'Minutes' },
  moodScale:                { type: 'enum',    string: 'Mood scale' },
  captureMoodFromEmployee:  { type: 'boolean', string: 'Mood (emp)' },
  captureMoodFromManager:   { type: 'boolean', string: 'Mood (mgr)' },
  captureWorkload:          { type: 'boolean', string: 'Workload' },
  captureWellbeing:         { type: 'boolean', string: 'Wellbeing' },
  captureWins:              { type: 'boolean', string: 'Wins' },
  captureBlockers:          { type: 'boolean', string: 'Blockers' },
  capturePriorities:        { type: 'boolean', string: 'Priorities' },
  captureGoalProgress:      { type: 'boolean', string: 'Goal progress' },
  captureLearnings:         { type: 'boolean', string: 'Learnings' },
  sequence:                 { type: 'integer', string: 'Sequence' },
  isActive:                 { type: 'boolean', string: 'Active' },
  isDefault:                { type: 'boolean', string: 'Default' },
  version:                  { type: 'integer', string: 'Version' },
  description:              { type: 'text',    string: 'Description' },
}

const oneOnOneFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  seriesCode:                 { type: 'string',   string: 'Series' },
  managerEmployeeId:          { type: 'many2one', string: 'Manager',    reference: 'hr_employees' },
  employeeId:                 { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  templateId:                 { type: 'many2one', string: 'Template',   reference: 'hr_checkin_templates' },
  meetingKind:                { type: 'enum',     string: 'Kind' },
  scheduledAt:                { type: 'datetime', string: 'Scheduled' },
  scheduledDurationMinutes:   { type: 'integer',  string: 'Duration (m)' },
  locationOrUrl:              { type: 'string',   string: 'Location / URL' },
  actualStartedAt:            { type: 'datetime', string: 'Started',     readonly: true },
  actualEndedAt:              { type: 'datetime', string: 'Ended',       readonly: true },
  actualDurationMinutes:      { type: 'integer',  string: 'Actual (m)',  readonly: true },
  employeePreNotes:           { type: 'text',     string: 'Employee pre-notes' },
  managerPreNotes:            { type: 'text',     string: 'Manager pre-notes' },
  publicSummary:              { type: 'text',     string: 'Shared summary' },
  employeePrivateNotes:       { type: 'text',     string: 'Employee private notes' },
  managerPrivateNotes:        { type: 'text',     string: 'Manager private notes' },
  agendaItemCount:            { type: 'integer',  string: 'Agenda items',    readonly: true },
  actionItemCount:            { type: 'integer',  string: 'Action items',    readonly: true },
  completedActionItemCount:   { type: 'integer',  string: 'Completed',       readonly: true },
  rescheduledCount:           { type: 'integer',  string: 'Rescheduled',     readonly: true },
  cancelledCount:             { type: 'integer',  string: 'Cancelled',       readonly: true },
  lastRescheduledBy:          { type: 'enum',     string: 'Last rescheduled by' },
  employeeRating:             { type: 'integer',  string: 'Emp rating' },
  managerRating:              { type: 'integer',  string: 'Mgr rating' },
  employeeFelt:               { type: 'enum',     string: 'Employee felt' },
  coversAppraisalId:          { type: 'many2one', string: 'Appraisal',  reference: 'hr_appraisals' },
  careerConversationId:       { type: 'many2one', string: 'Career conv',reference: 'hr_career_conversations' },
  state:                      { type: 'enum',     string: 'Status' },
  nextScheduledAt:            { type: 'datetime', string: 'Next scheduled' },
}

const noteFields: FieldMap = {
  oneOnOneId:               { type: 'many2one', string: '1:1',           reference: 'hr_one_on_ones' },
  sequence:                 { type: 'integer',  string: '#' },
  addedByEmployeeId:        { type: 'many2one', string: 'Added by',      reference: 'hr_employees' },
  noteKind:                 { type: 'enum',     string: 'Kind' },
  title:                    { type: 'string',   string: 'Title' },
  body:                     { type: 'text',     string: 'Body' },
  visibility:               { type: 'enum',     string: 'Visibility' },
  isPrivate:                { type: 'boolean',  string: 'Private' },
  assignedToEmployeeId:     { type: 'many2one', string: 'Assigned to',   reference: 'hr_employees' },
  dueDate:                  { type: 'date',     string: 'Due' },
  completedAt:              { type: 'datetime', string: 'Completed at',  readonly: true },
  completedByEmployeeId:    { type: 'many2one', string: 'Completed by',  reference: 'hr_employees' },
  carriedForwardFromNoteId: { type: 'many2one', string: 'Carried from',  reference: 'hr_one_on_one_notes' },
  relatedGoalId:            { type: 'many2one', string: 'Goal',          reference: 'hr_goals' },
  relatedDevelopmentGoalId: { type: 'many2one', string: 'Dev goal',      reference: 'hr_development_goals' },
  state:                    { type: 'enum',     string: 'Status' },
}

const weeklyFields: FieldMap = {
  employeeId:         { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  managerEmployeeId:  { type: 'many2one', string: 'Manager',     reference: 'hr_employees' },
  departmentId:       { type: 'many2one', string: 'Department',  reference: 'hr_departments' },
  templateId:         { type: 'many2one', string: 'Template',    reference: 'hr_checkin_templates' },
  weekStartDate:      { type: 'date',     string: 'Week of' },
  weekEndDate:        { type: 'date',     string: 'Week ends' },
  weekLabel:          { type: 'string',   string: 'Week label' },
  dueAt:              { type: 'datetime', string: 'Due' },
  submittedAt:        { type: 'datetime', string: 'Submitted',   readonly: true },
  moodScore:          { type: 'integer',  string: 'Mood' },
  moodLabel:          { type: 'enum',     string: 'Mood label' },
  workloadLevel:      { type: 'enum',     string: 'Workload' },
  wellbeingScore:     { type: 'integer',  string: 'Wellbeing' },
  sentimentScore:     { type: 'decimal',  string: 'Sentiment',   readonly: true },
  wins:               { type: 'text',     string: 'Wins' },
  challenges:         { type: 'text',     string: 'Challenges' },
  priorities:         { type: 'text',     string: 'Priorities' },
  blockers:           { type: 'text',     string: 'Blockers' },
  helpNeeded:         { type: 'text',     string: 'Help needed' },
  learnings:          { type: 'text',     string: 'Learnings' },
  gratitudeFor:       { type: 'text',     string: 'Gratitude' },
  shoutoutFor:        { type: 'string',   string: 'Shoutout for' },
  managerReviewedAt:  { type: 'datetime', string: 'Mgr reviewed',readonly: true },
  managerComment:     { type: 'text',     string: 'Mgr comment' },
  flaggedForFollowUp: { type: 'boolean',  string: 'Flagged' },
  followUpReason:     { type: 'string',   string: 'Follow-up reason' },
  followUpAt:         { type: 'datetime', string: 'Follow-up at' },
  state:              { type: 'enum',     string: 'Status' },
}

const highFiveFields: FieldMap = {
  fromEmployeeId:     { type: 'many2one', string: 'From',           reference: 'hr_employees' },
  toEmployeeId:       { type: 'many2one', string: 'To',             reference: 'hr_employees' },
  message:            { type: 'string',   string: 'Message' },
  valueTag:           { type: 'string',   string: 'Value tag' },
  sourceContext:      { type: 'enum',     string: 'Source' },
  weeklyCheckinId:    { type: 'many2one', string: 'Weekly check-in',reference: 'hr_weekly_checkins' },
  oneOnOneId:         { type: 'many2one', string: '1:1',            reference: 'hr_one_on_ones' },
  upgradedToKudosId:  { type: 'many2one', string: 'Upgraded to kudos', reference: 'hr_kudos' },
  isPublic:           { type: 'boolean',  string: 'Public' },
}

const devGoalFields: FieldMap = {
  code:                     { type: 'string',   string: 'Code' },
  title:                    { type: 'string',   string: 'Title' },
  employeeId:               { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  managerId:                { type: 'many2one', string: 'Manager',     reference: 'hr_employees' },
  mentorId:                 { type: 'many2one', string: 'Mentor',      reference: 'hr_employees' },
  coachId:                  { type: 'many2one', string: 'Coach',       reference: 'hr_employees' },
  developmentArea:          { type: 'enum',     string: 'Area' },
  horizon:                  { type: 'enum',     string: 'Horizon' },
  motivation:               { type: 'text',     string: 'Motivation' },
  successCriteria:          { type: 'text',     string: 'Success criteria' },
  targetSkill:              { type: 'string',   string: 'Target skill' },
  targetSkillLevel:         { type: 'enum',     string: 'Target level' },
  targetJobPositionId:      { type: 'many2one', string: 'Target position', reference: 'hr_job_positions' },
  targetCertificationId:    { type: 'many2one', string: 'Target cert', reference: 'hr_certifications' },
  startDate:                { type: 'date',     string: 'Start' },
  targetDate:               { type: 'date',     string: 'Target' },
  completedDate:            { type: 'date',     string: 'Completed' },
  progressPercent:          { type: 'decimal',  string: 'Progress %' },
  confidenceLevel:          { type: 'enum',     string: 'Confidence' },
  plannedStretchAssignments:{ type: 'text',     string: 'Stretch assignments' },
  plannedReading:           { type: 'text',     string: 'Reading' },
  plannedRelationships:     { type: 'text',     string: 'Relationships' },
  plannedExperiences:       { type: 'text',     string: 'Experiences' },
  visibility:               { type: 'enum',     string: 'Visibility' },
  state:                    { type: 'enum',     string: 'Status' },
  description:              { type: 'text',     string: 'Description' },
}

const careerConvFields: FieldMap = {
  code:                          { type: 'string',   string: 'Code' },
  employeeId:                    { type: 'many2one', string: 'Employee',       reference: 'hr_employees' },
  managerEmployeeId:             { type: 'many2one', string: 'Manager',        reference: 'hr_employees' },
  hrBusinessPartnerId:           { type: 'many2one', string: 'HRBP',           reference: 'hr_employees' },
  mentorEmployeeId:              { type: 'many2one', string: 'Mentor',         reference: 'hr_employees' },
  conversationDate:              { type: 'date',     string: 'Date' },
  conversationKind:              { type: 'enum',     string: 'Kind' },
  durationMinutes:               { type: 'integer',  string: 'Duration (m)' },
  aspirationStatement:           { type: 'text',     string: 'Aspiration' },
  careerHorizonYears:            { type: 'integer',  string: 'Horizon (yr)' },
  preferredCareerTrack:          { type: 'enum',     string: 'Track' },
  targetJobPositionId:           { type: 'many2one', string: 'Target position',reference: 'hr_job_positions' },
  targetGradeId:                 { type: 'many2one', string: 'Target grade',   reference: 'hr_pay_grades' },
  targetDepartmentId:            { type: 'many2one', string: 'Target dept',    reference: 'hr_departments' },
  targetLocationCity:            { type: 'string',   string: 'Target city' },
  targetLocationCountry:         { type: 'string',   string: 'Target country' },
  willingnessToRelocate:         { type: 'boolean',  string: 'Relocate?' },
  willingnessToTravel:           { type: 'boolean',  string: 'Travel?' },
  interestedInRotations:         { type: 'boolean',  string: 'Rotations?' },
  interestedInMentoring:         { type: 'boolean',  string: 'Mentor others?' },
  interestedInBeingMentored:     { type: 'boolean',  string: 'Be mentored?' },
  constraints:                   { type: 'text',     string: 'Constraints' },
  strengthsToBuildOn:            { type: 'text',     string: 'Strengths' },
  experiencesNeeded:             { type: 'text',     string: 'Experiences needed' },
  blockers:                      { type: 'text',     string: 'Blockers' },
  employeeReportedFlightRisk:    { type: 'enum',     string: 'Emp flight risk' },
  managerReportedFlightRisk:     { type: 'enum',     string: 'Mgr flight risk' },
  nextStepsPlan:                 { type: 'text',     string: 'Next steps' },
  plannedStretchAssignments:     { type: 'text',     string: 'Stretch assignments' },
  plannedMentorAssignments:      { type: 'text',     string: 'Mentor assignments' },
  sharedWithEmployee:            { type: 'boolean',  string: 'Shared with employee' },
  sharedWithHr:                  { type: 'boolean',  string: 'Shared with HR' },
  feedsTalentReview:             { type: 'boolean',  string: 'Feeds talent review' },
  privateManagerNote:            { type: 'text',     string: 'Mgr private note' },
  privateHrNote:                 { type: 'text',     string: 'HR private note' },
  state:                         { type: 'enum',     string: 'Status' },
  nextConversationDueDate:       { type: 'date',     string: 'Next due' },
}

export const allHrmsCheckinsViews = [
  ...auto('hrctpl', 'CheckinTemplate', templateFields, {
    orderBy: ['templateKind', 'sequence'],
    filters: [
      { id: 'one_on_one', name: '1:1 templates',  domain: [['templateKind', 'in', ['one_on_one_weekly', 'one_on_one_biweekly', 'one_on_one_monthly']]] },
      { id: 'weekly',     name: 'Weekly check-in',domain: [['cadence', '=', 'weekly']] },
      { id: 'active',     name: 'Active',         domain: [['isActive', '=', true]] },
    ],
  }),
  ...auto('hr1on1', 'OneOnOne', oneOnOneFields, {
    orderBy: ['-scheduledAt'],
    filters: [
      { id: 'my_team',       name: 'My team',           domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'with_my_mgr',   name: 'With my manager',   domain: [['employeeId', '=', '{me}']] },
      { id: 'today',         name: 'Today',             domain: [['scheduledAt', '>=', '{today}'], ['scheduledAt', '<', '{today_plus_1}']] },
      { id: 'this_week',     name: 'This week',         domain: [['scheduledAt', '>=', '{week_start}'], ['scheduledAt', '<=', '{week_end}']] },
      { id: 'overdue',       name: 'Pending follow-up', domain: [['state', '=', 'pending_followup']] },
      { id: 'completed',     name: 'Completed',         domain: [['state', '=', 'completed']] },
    ],
    actions: ['one_on_one_start', 'one_on_one_complete', 'one_on_one_cancel'],
    smartButtons: [
      { label: 'Notes',  icon: 'list',           model: 'hr_one_on_one_notes', domain: [['oneOnOneId', '=', '{id}']] },
      { label: 'Series', icon: 'history',        model: 'hr_one_on_ones',      domain: [['seriesCode', '=', '{seriesCode}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'managerEmployeeId', 'scheduledAt', 'meetingKind', 'employeeFelt'], header: 'employeeId', subtitle: 'scheduledAt' },
    formLayout: {
      header: [{ columns: 4, fields: ['employeeId', 'managerEmployeeId', 'scheduledAt', 'state'] }],
      tabs: [
        { name: 'Pre-meeting', groups: [
          { columns: 1, fields: ['employeePreNotes'] },
          { columns: 1, fields: ['managerPreNotes'] },
        ]},
        { name: 'In meeting',  groups: [
          { columns: 1, fields: ['publicSummary'] },
          { columns: 3, fields: ['actualStartedAt', 'actualEndedAt', 'actualDurationMinutes'] },
        ]},
        { name: 'Private notes', groups: [
          { columns: 1, fields: ['employeePrivateNotes'] },
          { columns: 1, fields: ['managerPrivateNotes'] },
          { columns: 3, fields: ['employeeFelt', 'employeeRating', 'managerRating'] },
        ]},
        { name: 'Linked',       groups: [
          { columns: 2, fields: ['coversAppraisalId', 'careerConversationId'] },
          { columns: 2, fields: ['agendaItemCount', 'actionItemCount'] },
        ]},
      ],
    },
  }),
  ...auto('hr1n', 'OneOnOneNote', noteFields, {
    orderBy: ['oneOnOneId', 'sequence'],
    filters: [
      { id: 'assigned_me', name: 'Assigned to me', domain: [['assignedToEmployeeId', '=', '{me}']] },
      { id: 'open',        name: 'Open',           domain: [['state', '=', 'open']] },
      { id: 'overdue',     name: 'Overdue',        domain: [['dueDate', '<', '{today}'], ['state', '!=', 'completed']] },
    ],
    actions: ['one_on_one_note_mark_complete'],
  }),
  ...auto('hrwk',  'WeeklyCheckin', weeklyFields, {
    orderBy: ['-weekStartDate'],
    filters: [
      { id: 'mine',         name: 'Mine',            domain: [['employeeId', '=', '{me}']] },
      { id: 'team',         name: 'My team',         domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'this_week',    name: 'This week',       domain: [['weekStartDate', '>=', '{week_start}']] },
      { id: 'low_mood',     name: 'Low mood',        domain: [['moodLabel', 'in', ['rough', 'meh', 'overwhelmed']]] },
      { id: 'overloaded',   name: 'Overloaded',      domain: [['workloadLevel', '=', 'overloaded']] },
      { id: 'flagged',      name: 'Flagged',         domain: [['flaggedForFollowUp', '=', true]] },
    ],
    actions: ['weekly_checkin_submit', 'weekly_checkin_mark_reviewed'],
    kanban: { groupBy: 'moodLabel', cardFields: ['employeeId', 'weekStartDate', 'wins', 'priorities', 'workloadLevel'], header: 'employeeId', subtitle: 'weekStartDate' },
    formLayout: {
      header: [{ columns: 5, fields: ['employeeId', 'weekStartDate', 'moodLabel', 'workloadLevel', 'state'] }],
      tabs: [
        { name: 'My week',  groups: [
          { columns: 1, fields: ['wins'] },
          { columns: 1, fields: ['challenges'] },
          { columns: 1, fields: ['priorities'] },
          { columns: 1, fields: ['blockers'] },
          { columns: 1, fields: ['helpNeeded'] },
        ]},
        { name: 'Wellbeing', groups: [
          { columns: 3, fields: ['moodScore', 'wellbeingScore', 'sentimentScore'] },
          { columns: 1, fields: ['gratitudeFor'] },
          { columns: 2, fields: ['shoutoutFor', 'shoutoutEmployeeIds'] },
        ]},
        { name: 'Goals',    groups: [
          { columns: 1, fields: ['goalUpdates'] },
          { columns: 1, fields: ['okrCheckIns'] },
          { columns: 1, fields: ['learnings'] },
        ]},
        { name: 'Manager review', groups: [
          { columns: 3, fields: ['managerReviewedAt', 'flaggedForFollowUp', 'followUpAt'] },
          { columns: 1, fields: ['managerComment'] },
          { columns: 1, fields: ['followUpReason'] },
        ]},
      ],
    },
  }),
  ...auto('hrhf',  'HighFive', highFiveFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'received', name: 'Received',  domain: [['toEmployeeId', '=', '{me}']] },
      { id: 'sent',     name: 'Sent',      domain: [['fromEmployeeId', '=', '{me}']] },
    ],
  }),
  ...auto('hrdg',  'DevelopmentGoal', devGoalFields, {
    orderBy: ['-targetDate'],
    filters: [
      { id: 'mine',     name: 'Mine',         domain: [['employeeId', '=', '{me}']] },
      { id: 'team',     name: 'My team',      domain: [['managerId', '=', '{me}']] },
      { id: 'active',   name: 'Active',       domain: [['state', '=', 'active']] },
      { id: 'at_risk',  name: 'At risk',      domain: [['confidenceLevel', 'in', ['at_risk', 'off_track']]] },
      { id: 'achieved', name: 'Achieved',     domain: [['state', '=', 'achieved']] },
    ],
    actions: ['development_goal_mark_active', 'development_goal_mark_achieved'],
    smartButtons: [
      { label: 'Linked courses', icon: 'book-open',    model: 'hr_learning_enrollments', domain: [['employeeId', '=', '{employeeId}']] },
    ],
    kanban: { groupBy: 'developmentArea', cardFields: ['title', 'employeeId', 'progressPercent', 'confidenceLevel', 'targetDate'], header: 'title', subtitle: 'employeeId' },
  }),
  ...auto('hrcc',  'CareerConversation', careerConvFields, {
    orderBy: ['-conversationDate'],
    filters: [
      { id: 'mine',        name: 'Mine',         domain: [['employeeId', '=', '{me}']] },
      { id: 'team',        name: 'My team',      domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'overdue',     name: 'Overdue',      domain: [['nextConversationDueDate', '<', '{today}']] },
      { id: 'high_risk',   name: 'High flight risk', domain: [['employeeReportedFlightRisk', 'in', ['high', 'imminent']]] },
      { id: 'mgr_risk',    name: 'Mgr-flagged risk', domain: [['managerReportedFlightRisk', 'in', ['high', 'imminent']]] },
    ],
    actions: ['career_conversation_complete'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'conversationDate', 'preferredCareerTrack', 'targetJobPositionId', 'employeeReportedFlightRisk'], header: 'employeeId', subtitle: 'conversationKind' },
    formLayout: {
      header: [{ columns: 4, fields: ['employeeId', 'managerEmployeeId', 'conversationDate', 'state'] }],
      tabs: [
        { name: 'Aspiration', groups: [
          { columns: 1, fields: ['aspirationStatement'] },
          { columns: 3, fields: ['preferredCareerTrack', 'careerHorizonYears', 'conversationKind'] },
          { columns: 3, fields: ['targetJobPositionId', 'targetGradeId', 'targetDepartmentId'] },
          { columns: 2, fields: ['targetLocationCity', 'targetLocationCountry'] },
        ]},
        { name: 'Mobility',  groups: [
          { columns: 3, fields: ['willingnessToRelocate', 'willingnessToTravel', 'interestedInRotations'] },
          { columns: 2, fields: ['interestedInMentoring', 'interestedInBeingMentored'] },
          { columns: 1, fields: ['constraints'] },
        ]},
        { name: 'Growth',    groups: [
          { columns: 1, fields: ['strengthsToBuildOn'] },
          { columns: 1, fields: ['experiencesNeeded'] },
          { columns: 1, fields: ['blockers'] },
        ]},
        { name: 'Flight risk', groups: [
          { columns: 2, fields: ['employeeReportedFlightRisk', 'managerReportedFlightRisk'] },
        ]},
        { name: 'Next steps', groups: [
          { columns: 1, fields: ['nextStepsPlan'] },
          { columns: 2, fields: ['plannedStretchAssignments', 'plannedMentorAssignments'] },
          { columns: 1, fields: ['nextConversationDueDate'] },
        ]},
        { name: 'Privacy',   groups: [
          { columns: 3, fields: ['sharedWithEmployee', 'sharedWithHr', 'feedsTalentReview'] },
          { columns: 1, fields: ['privateManagerNote'] },
          { columns: 1, fields: ['privateHrNote'] },
        ]},
      ],
    },
  }),
]

export { allHrmsCheckinsViews as allViews }
