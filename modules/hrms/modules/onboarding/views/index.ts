/**
 * hrms.onboarding views — templates, template tasks (the catalog),
 * the materialised plan + task instances, and the exit interview
 * form (centerpiece for the leavers analytics view).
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.onboarding', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.onboarding', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.onboarding', is_default: true,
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
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Name' },
  journeyType:           { type: 'enum',     string: 'Journey' },
  jobPositionId:         { type: 'many2one', string: 'Position',     reference: 'hr_job_positions' },
  departmentId:          { type: 'many2one', string: 'Department',   reference: 'hr_departments' },
  companyId:             { type: 'many2one', string: 'Company',      reference: 'companies' },
  countryCode:           { type: 'string',   string: 'Country' },
  employmentType:        { type: 'enum',     string: 'Employment type' },
  durationDays:          { type: 'integer',  string: 'Duration (days)' },
  autoStart:             { type: 'boolean',  string: 'Auto-start' },
  notifyManager:         { type: 'boolean',  string: 'Notify manager' },
  notifyBuddy:           { type: 'boolean',  string: 'Notify buddy' },
  introductionUrl:       { type: 'string',   string: 'Intro URL' },
  welcomeMessage:        { type: 'text',     string: 'Welcome message' },
  triggerEvent:          { type: 'string',   string: 'Trigger event' },
  priorityOrder:         { type: 'integer',  string: 'Priority' },
  isActive:              { type: 'boolean',  string: 'Active' },
  version:               { type: 'integer',  string: 'Version' },
  description:           { type: 'text',     string: 'Description' },
}

const templateTaskFields: FieldMap = {
  templateId:                  { type: 'many2one', string: 'Template',     reference: 'hr_onboarding_templates' },
  code:                        { type: 'string',   string: 'Code' },
  name:                        { type: 'string',   string: 'Name' },
  stage:                       { type: 'enum',     string: 'Stage' },
  sequence:                    { type: 'integer',  string: 'Seq' },
  taskKind:                    { type: 'enum',     string: 'Kind' },
  assigneeRule:                { type: 'enum',     string: 'Assignee rule' },
  specificAssigneeEmployeeId:  { type: 'many2one', string: 'Specific assignee', reference: 'hr_employees' },
  documentTemplateId:          { type: 'many2one', string: 'Document tpl', reference: 'hr_document_templates' },
  courseCode:                  { type: 'string',   string: 'Course' },
  assetCategoryCode:           { type: 'string',   string: 'Asset category' },
  accessRoleCode:              { type: 'string',   string: 'Access role' },
  integrationKey:              { type: 'string',   string: 'Integration' },
  offsetDays:                  { type: 'integer',  string: 'Offset days' },
  dueOffsetDays:               { type: 'integer',  string: 'Due offset' },
  estimatedMinutes:            { type: 'integer',  string: 'Est. minutes' },
  predecessorCode:             { type: 'string',   string: 'Predecessor' },
  blocksProgression:           { type: 'boolean',  string: 'Blocks' },
  isMandatory:                 { type: 'boolean',  string: 'Mandatory' },
  autoComplete:                { type: 'boolean',  string: 'Auto-complete' },
  notifyEmployee:              { type: 'boolean',  string: 'Notify employee' },
  notifyAssignee:              { type: 'boolean',  string: 'Notify assignee' },
  instructions:                { type: 'text',     string: 'Instructions' },
  description:                 { type: 'text',     string: 'Description' },
}

const planFields: FieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Title' },
  templateId:            { type: 'many2one', string: 'Template',    reference: 'hr_onboarding_templates' },
  journeyType:           { type: 'enum',     string: 'Journey' },
  employeeId:            { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  applicantId:           { type: 'many2one', string: 'Applicant',   reference: 'hr_applicants' },
  jobPositionId:         { type: 'many2one', string: 'Position',    reference: 'hr_job_positions' },
  departmentId:          { type: 'many2one', string: 'Department',  reference: 'hr_departments' },
  managerId:             { type: 'many2one', string: 'Manager',     reference: 'hr_employees' },
  buddyId:               { type: 'many2one', string: 'Buddy',       reference: 'hr_employees' },
  mentorId:              { type: 'many2one', string: 'Mentor',      reference: 'hr_employees' },
  hrBusinessPartnerId:   { type: 'many2one', string: 'HRBP',        reference: 'hr_employees' },
  startDate:             { type: 'date',     string: 'Start' },
  expectedEndDate:       { type: 'date',     string: 'Expected end' },
  actualEndDate:         { type: 'date',     string: 'Actual end' },
  durationDays:          { type: 'integer',  string: 'Duration' },
  welcomeSentAt:         { type: 'datetime', string: 'Welcome sent',    readonly: true },
  introductionSentAt:    { type: 'datetime', string: 'Intro sent',      readonly: true },
  pulseScore:            { type: 'decimal',  string: 'Pulse score' },
  totalTasks:            { type: 'integer',  string: 'Total tasks',     readonly: true },
  completedTasks:        { type: 'integer',  string: 'Completed',       readonly: true },
  blockedTasks:          { type: 'integer',  string: 'Blocked',         readonly: true },
  overdueTasks:          { type: 'integer',  string: 'Overdue',         readonly: true },
  progressPercent:       { type: 'decimal',  string: 'Progress %',      readonly: true },
  healthColor:           { type: 'enum',     string: 'Health' },
  source:                { type: 'string',   string: 'Source' },
  state:                 { type: 'enum',     string: 'Status' },
  notes:                 { type: 'text',     string: 'Notes' },
}

const taskFields: FieldMap = {
  planId:                 { type: 'many2one', string: 'Plan',          reference: 'hr_onboarding_plans' },
  templateTaskId:         { type: 'many2one', string: 'Template task', reference: 'hr_onboarding_template_tasks' },
  employeeId:             { type: 'many2one', string: 'Employee',      reference: 'hr_employees' },
  code:                   { type: 'string',   string: 'Code' },
  name:                   { type: 'string',   string: 'Title' },
  stage:                  { type: 'enum',     string: 'Stage' },
  sequence:               { type: 'integer',  string: 'Seq' },
  taskKind:               { type: 'enum',     string: 'Kind' },
  assigneeRule:           { type: 'enum',     string: 'Assignee rule' },
  assigneeEmployeeId:     { type: 'many2one', string: 'Assignee',      reference: 'hr_employees' },
  delegatedToEmployeeId:  { type: 'many2one', string: 'Delegated to',  reference: 'hr_employees' },
  scheduledDate:          { type: 'date',     string: 'Scheduled' },
  dueDate:                { type: 'date',     string: 'Due' },
  completedAt:            { type: 'datetime', string: 'Completed at',  readonly: true },
  completedByEmployeeId:  { type: 'many2one', string: 'Completed by',  reference: 'hr_employees' },
  skippedAt:              { type: 'datetime', string: 'Skipped at',    readonly: true },
  skipReason:             { type: 'string',   string: 'Skip reason' },
  estimatedMinutes:       { type: 'integer',  string: 'Est. minutes' },
  actualMinutes:          { type: 'integer',  string: 'Actual minutes' },
  blocksProgression:      { type: 'boolean',  string: 'Blocks' },
  isMandatory:            { type: 'boolean',  string: 'Mandatory' },
  documentTemplateId:     { type: 'many2one', string: 'Document tpl',  reference: 'hr_document_templates' },
  documentId:             { type: 'many2one', string: 'Document',      reference: 'hr_documents' },
  documentRequestId:      { type: 'many2one', string: 'Doc request',   reference: 'hr_document_requests' },
  courseCode:             { type: 'string',   string: 'Course' },
  assetCategoryCode:      { type: 'string',   string: 'Asset cat' },
  accessRoleCode:         { type: 'string',   string: 'Access role' },
  integrationKey:         { type: 'string',   string: 'Integration' },
  integrationStatus:      { type: 'string',   string: 'Integration status' },
  instructions:           { type: 'text',     string: 'Instructions' },
  completionEvidenceUrl:  { type: 'string',   string: 'Evidence URL' },
  completionNote:         { type: 'text',     string: 'Completion note' },
  state:                  { type: 'enum',     string: 'Status' },
  description:            { type: 'text',     string: 'Description' },
}

const exitFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  employeeId:                 { type: 'many2one', string: 'Employee',         reference: 'hr_employees' },
  planId:                     { type: 'many2one', string: 'Plan',             reference: 'hr_onboarding_plans' },
  interviewedByEmployeeId:    { type: 'many2one', string: 'Interviewer',      reference: 'hr_employees' },
  interviewType:              { type: 'enum',     string: 'Type' },
  method:                     { type: 'enum',     string: 'Method' },
  noticePeriodDays:           { type: 'integer',  string: 'Notice period' },
  noticeStartDate:            { type: 'date',     string: 'Notice start' },
  lastWorkingDate:            { type: 'date',     string: 'Last working day' },
  interviewDate:              { type: 'date',     string: 'Interview date' },
  primaryReason:              { type: 'enum',     string: 'Primary reason' },
  secondaryReasons:           { type: 'tags',     string: 'Secondary reasons' },
  overallSatisfaction:        { type: 'decimal',  string: 'Overall' },
  managerSatisfaction:        { type: 'decimal',  string: 'Manager' },
  compensationSatisfaction:   { type: 'decimal',  string: 'Compensation' },
  cultureSatisfaction:        { type: 'decimal',  string: 'Culture' },
  growthSatisfaction:         { type: 'decimal',  string: 'Growth' },
  enpsScore:                  { type: 'integer',  string: 'eNPS' },
  wouldRecommend:             { type: 'boolean',  string: 'Would recommend' },
  whatWorked:                 { type: 'text',     string: 'What worked' },
  whatDidnt:                  { type: 'text',     string: "What didn't" },
  suggestions:                { type: 'text',     string: 'Suggestions' },
  competitorJoining:          { type: 'string',   string: 'Joining' },
  competitorRoleLevel:        { type: 'string',   string: 'Role level' },
  competitorComp:             { type: 'decimal',  string: 'Competitor comp' },
  competitorCurrencyCode:     { type: 'string',   string: 'Currency' },
  eligibleForRehire:          { type: 'boolean',  string: 'Rehire?' },
  rehireRecommendation:       { type: 'text',     string: 'Rehire note' },
  knowledgeTransferStatus:    { type: 'enum',     string: 'KT status' },
  handoverDocumentUrl:        { type: 'string',   string: 'Handover URL' },
  privateHrNote:              { type: 'text',     string: 'HR note' },
  sharedWithManager:          { type: 'boolean',  string: 'Shared with mgr' },
  state:                      { type: 'enum',     string: 'Status' },
}

export const allHrmsOnboardingViews = [
  ...auto('hronbtpl', 'OnboardingTemplate', templateFields, {
    orderBy: ['journeyType', 'priorityOrder'],
    filters: [
      { id: 'onboarding', name: 'Onboarding', domain: [['journeyType', '=', 'onboarding']] },
      { id: 'offboarding',name: 'Offboarding',domain: [['journeyType', '=', 'offboarding']] },
      { id: 'active',     name: 'Active',     domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Tasks', icon: 'list', model: 'hr_onboarding_template_tasks', domain: [['templateId', '=', '{id}']] },
      { label: 'Plans', icon: 'play', model: 'hr_onboarding_plans',          domain: [['templateId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'journeyType', cardFields: ['code', 'name', 'departmentId', 'durationDays', 'isActive'], header: 'name', subtitle: 'journeyType' },
  }),
  ...auto('hronbtpt', 'OnboardingTemplateTask', templateTaskFields, {
    orderBy: ['templateId', 'sequence'],
  }),
  ...auto('hronbp', 'OnboardingPlan', planFields, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'mine',        name: 'Mine',        domain: [['employeeId', '=', '{me}']] },
      { id: 'in_progress', name: 'In progress', domain: [['state', '=', 'in_progress']] },
      { id: 'red',         name: 'At risk',     domain: [['healthColor', 'in', ['amber', 'red']]] },
      { id: 'completed',   name: 'Completed',   domain: [['state', '=', 'completed']] },
      { id: 'offboarding', name: 'Offboarding', domain: [['journeyType', '=', 'offboarding']] },
    ],
    actions: ['onboarding_plan_start', 'onboarding_plan_complete'],
    smartButtons: [
      { label: 'Tasks', icon: 'list-tree',   model: 'hr_onboarding_tasks', domain: [['planId', '=', '{id}']] },
      { label: 'Documents',  icon: 'folder', model: 'hr_documents',        domain: [['relatedTable', '=', 'hr_employees'], ['relatedId', '=', '{employeeId}']] },
      { label: 'Exit interview', icon: 'message-circle', model: 'hr_exit_interviews', domain: [['planId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'jobPositionId', 'progressPercent', 'healthColor', 'expectedEndDate'], header: 'name', subtitle: 'employeeId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'employeeId', 'journeyType', 'state'] }],
      tabs: [
        { name: 'Overview',  groups: [
          { columns: 3, fields: ['templateId', 'jobPositionId', 'departmentId'] },
          { columns: 3, fields: ['managerId', 'hrBusinessPartnerId', 'buddyId'] },
          { columns: 2, fields: ['mentorId', 'applicantId'] },
        ]},
        { name: 'Timeline',  groups: [
          { columns: 3, fields: ['startDate', 'expectedEndDate', 'actualEndDate'] },
          { columns: 2, fields: ['durationDays', 'source'] },
          { columns: 2, fields: ['welcomeSentAt', 'introductionSentAt'] },
        ]},
        { name: 'Progress',  groups: [
          { columns: 4, fields: ['totalTasks', 'completedTasks', 'blockedTasks', 'overdueTasks'] },
          { columns: 3, fields: ['progressPercent', 'healthColor', 'pulseScore'] },
        ]},
        { name: 'Notes',     groups: [{ columns: 1, fields: ['notes'] }] },
      ],
    },
  }),
  ...auto('hronbt', 'OnboardingTask', taskFields, {
    orderBy: ['planId', 'sequence'],
    filters: [
      { id: 'mine',     name: 'Assigned to me', domain: [['assigneeEmployeeId', '=', '{me}']] },
      { id: 'open',     name: 'Open',           domain: [['state', '=', 'open']] },
      { id: 'overdue',  name: 'Overdue',        domain: [['dueDate', '<', '{today}'], ['state', '!=', 'completed']] },
      { id: 'blocked',  name: 'Blocked',        domain: [['state', '=', 'blocked']] },
    ],
    actions: ['onboarding_task_mark_complete', 'onboarding_task_skip'],
    kanban: { groupBy: 'state', cardFields: ['name', 'employeeId', 'assigneeEmployeeId', 'dueDate', 'stage'], header: 'name', subtitle: 'employeeId' },
  }),
  ...auto('hrexit', 'ExitInterview', exitFields, {
    orderBy: ['-interviewDate'],
    filters: [
      { id: 'completed', name: 'Completed', domain: [['state', '=', 'completed']] },
      { id: 'scheduled', name: 'Scheduled', domain: [['state', '=', 'scheduled']] },
      { id: 'high_score',name: 'Promoters', domain: [['enpsScore', '>=', 9]] },
      { id: 'detractors',name: 'Detractors',domain: [['enpsScore', '<=', 6]] },
      { id: 'no_rehire', name: 'No-rehire', domain: [['eligibleForRehire', '=', false]] },
    ],
    actions: ['exit_interview_mark_completed'],
    kanban: { groupBy: 'primaryReason', cardFields: ['employeeId', 'interviewDate', 'overallSatisfaction', 'eligibleForRehire'], header: 'employeeId', subtitle: 'primaryReason' },
  }),
]

export { allHrmsOnboardingViews as allViews }
