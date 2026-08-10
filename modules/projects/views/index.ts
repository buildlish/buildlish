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
  id: string,
  model: string,
  cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'projects', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.name ? ['name'] : cols.code ? ['code'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'projects', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'projects', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy,
                bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const projectFields: FieldMap = {
  code:            { type: 'string',   string: 'Code' },
  name:            { type: 'string',   string: 'Name' },
  partnerId:       { type: 'many2one', string: 'Customer', reference: 'contacts' },
  managerId:       { type: 'many2one', string: 'Manager',  reference: 'users' },
  sponsorId:       { type: 'many2one', string: 'Sponsor',  reference: 'users' },
  departmentId:    { type: 'many2one', string: 'Department', reference: 'hr_departments' },
  branchId:        { type: 'many2one', string: 'Branch',   reference: 'branches' },
  parentProjectId: { type: 'many2one', string: 'Parent',   reference: 'projects' },
  stageId:         { type: 'many2one', string: 'Stage',    reference: 'project_stages' },
  state:           { type: 'enum',     string: 'State' },
  priority:        { type: 'enum',     string: 'Priority' },
  startDate:       { type: 'date',     string: 'Start' },
  endDate:         { type: 'date',     string: 'End' },
  actualStartDate: { type: 'date',     string: 'Actual start', readonly: true },
  actualEndDate:   { type: 'date',     string: 'Actual end',   readonly: true },
  currencyId:      { type: 'many2one', string: 'Currency', reference: 'currencies' },
  budgetAmount:    { type: 'decimal',  string: 'Budget' },
  spentAmount:     { type: 'decimal',  string: 'Spent',    readonly: true },
  invoicedAmount:  { type: 'decimal',  string: 'Invoiced', readonly: true },
  paidAmount:      { type: 'decimal',  string: 'Paid',     readonly: true },
  billingType:     { type: 'enum',     string: 'Billing' },
  hourlyRate:      { type: 'decimal',  string: 'Hourly rate' },
  retainerAmount:  { type: 'decimal',  string: 'Retainer' },
  progressPercent: { type: 'decimal',  string: 'Progress %' },
  milestoneCount:  { type: 'integer',  string: 'Milestones', readonly: true },
  completedMilestoneCount: { type: 'integer', string: 'Done', readonly: true },
  taskCount:       { type: 'integer',  string: 'Tasks',    readonly: true },
  color:           { type: 'color',    string: 'Color' },
  icon:            { type: 'string',   string: 'Icon' },
  tags:            { type: 'tags',     string: 'Tags' },
  isPublic:        { type: 'boolean',  string: 'Public' },
  isBillable:      { type: 'boolean',  string: 'Billable' },
  isActive:        { type: 'boolean',  string: 'Active' },
  description:     { type: 'text',     string: 'Description' },
  notes:           { type: 'text',     string: 'Notes' },
}

const stageFields: FieldMap = {
  code:        { type: 'string',  string: 'Code' },
  name:        { type: 'string',  string: 'Name' },
  color:       { type: 'color',   string: 'Color' },
  icon:        { type: 'string',  string: 'Icon' },
  sequence:    { type: 'integer', string: 'Seq' },
  isClosed:    { type: 'boolean', string: 'Closed' },
  isFold:      { type: 'boolean', string: 'Folded' },
  isActive:    { type: 'boolean', string: 'Active' },
  description: { type: 'text',    string: 'Description' },
}

const milestoneFields: FieldMap = {
  projectId:      { type: 'many2one', string: 'Project',  reference: 'projects' },
  name:           { type: 'string',   string: 'Name' },
  sequence:       { type: 'integer',  string: 'Seq' },
  state:          { type: 'enum',     string: 'State' },
  dueDate:        { type: 'date',     string: 'Due date' },
  completedAt:    { type: 'datetime', string: 'Completed at', readonly: true },
  isBillable:     { type: 'boolean',  string: 'Billable' },
  billableAmount: { type: 'decimal',  string: 'Amount' },
  currencyId:     { type: 'many2one', string: 'Currency', reference: 'currencies' },
  assigneeId:     { type: 'many2one', string: 'Assignee', reference: 'users' },
  invoiceLineId:  { type: 'many2one', string: 'Invoice line', reference: 'acc_invoice_lines', readonly: true },
  description:    { type: 'text',     string: 'Description' },
  notes:          { type: 'text',     string: 'Notes' },
}

const memberFields: FieldMap = {
  projectId:         { type: 'many2one', string: 'Project',  reference: 'projects' },
  userId:            { type: 'many2one', string: 'User',     reference: 'users' },
  role:              { type: 'enum',     string: 'Role' },
  allocationPercent: { type: 'decimal',  string: 'Allocation %' },
  hourlyRate:        { type: 'decimal',  string: 'Rate' },
  currencyId:        { type: 'many2one', string: 'Currency', reference: 'currencies' },
  joinedAt:          { type: 'date',     string: 'Joined' },
  leftAt:            { type: 'date',     string: 'Left' },
  isActive:          { type: 'boolean',  string: 'Active' },
  notes:             { type: 'text',     string: 'Notes' },
}

const taskFields: FieldMap = {
  projectId:      { type: 'many2one', string: 'Project',  reference: 'projects' },
  milestoneId:    { type: 'many2one', string: 'Milestone', reference: 'project_milestones' },
  parentTaskId:   { type: 'many2one', string: 'Parent',   reference: 'project_tasks' },
  name:           { type: 'string',   string: 'Name' },
  sequence:       { type: 'integer',  string: 'Seq' },
  state:          { type: 'enum',     string: 'State' },
  priority:       { type: 'enum',     string: 'Priority' },
  assigneeId:     { type: 'many2one', string: 'Assignee', reference: 'users' },
  reporterId:     { type: 'many2one', string: 'Reporter', reference: 'users' },
  reviewerId:     { type: 'many2one', string: 'Reviewer', reference: 'users' },
  startDate:      { type: 'date',     string: 'Start' },
  dueDate:        { type: 'date',     string: 'Due' },
  completedAt:    { type: 'datetime', string: 'Completed at', readonly: true },
  estimatedHours: { type: 'decimal',  string: 'Est. hrs' },
  actualHours:    { type: 'decimal',  string: 'Actual hrs' },
  isBillable:     { type: 'boolean',  string: 'Billable' },
  color:          { type: 'color',    string: 'Color' },
  tags:           { type: 'tags',     string: 'Tags' },
  description:    { type: 'text',     string: 'Description' },
}

export const allViews = [
  ...auto('project', 'Project', projectFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'active',      name: 'Active',     domain: [['state', 'in', ['in_progress', 'on_hold']]] },
      { id: 'in_progress', name: 'In progress',domain: [['state', '=', 'in_progress']] },
      { id: 'on_hold',     name: 'On hold',    domain: [['state', '=', 'on_hold']] },
      { id: 'completed',   name: 'Completed',  domain: [['state', '=', 'completed']] },
      { id: 'draft',       name: 'Draft',      domain: [['state', '=', 'draft']] },
      { id: 'over_budget', name: 'Over budget',domain: [['spentAmount', '>', 'budgetAmount']] },
      { id: 'mine',        name: 'My projects',domain: [['managerId', '=', '__current_user__']] },
    ],
    smartButtons: [
      { label: 'Milestones', icon: 'flag',         model: 'project_milestones', domain: [['projectId', '=', '{id}']] },
      { label: 'Tasks',      icon: 'check-square', model: 'project_tasks',      domain: [['projectId', '=', '{id}']] },
      { label: 'Sprints',    icon: 'rocket',       model: 'project_sprints',    domain: [['projectId', '=', '{id}']] },
      { label: 'Members',    icon: 'users',        model: 'project_members',    domain: [['projectId', '=', '{id}']] },
      { label: 'Risks',      icon: 'alert-triangle', model: 'project_risks',    domain: [['projectId', '=', '{id}']] },
      { label: 'Documents',  icon: 'file-text',    model: 'project_documents',  domain: [['projectId', '=', '{id}']] },
      { label: 'Expenses',   icon: 'wallet',       model: 'project_expenses',   domain: [['projectId', '=', '{id}']] },
      { label: 'Time entries', icon: 'clock',      model: 'ts_time_entries',    domain: [['projectId', '=', '{id}']] },
    ],
    actions: ['proj_start', 'proj_hold', 'proj_resume', 'proj_complete', 'proj_cancel'],
    listActions: ['proj_start', 'proj_complete'],
    kanban: { groupBy: 'stageId', cardFields: ['code', 'name', 'managerId', 'progressPercent', 'endDate'], subtitle: 'partnerId', colorField: 'priority' },
    formLayout: {
      header: [{ columns: 4, fields: ['code', 'name', 'managerId', 'state'] }],
      tabs: [
        { name: 'Details', groups: [
          { columns: 2, fields: ['description', 'partnerId', 'sponsorId', 'parentProjectId', 'departmentId', 'branchId'] },
          { columns: 2, fields: ['stageId', 'priority', 'color', 'icon', 'tags'] },
        ]},
        { name: 'Schedule', groups: [
          { columns: 2, fields: ['startDate', 'endDate', 'actualStartDate', 'actualEndDate'] },
          { columns: 2, fields: ['progressPercent'] },
        ]},
        { name: 'Billing', groups: [
          { columns: 2, fields: ['billingType', 'isBillable', 'currencyId', 'budgetAmount', 'hourlyRate', 'retainerAmount'] },
          { columns: 3, fields: ['spentAmount', 'invoicedAmount', 'paidAmount'] },
        ]},
        { name: 'Counters', groups: [{ columns: 3, fields: ['milestoneCount', 'completedMilestoneCount', 'taskCount', 'completedTaskCount'] }] },
        { name: 'Notes',    groups: [{ columns: 1, fields: ['notes'] }] },
      ],
    },
  }),
  ...auto('projectstage', 'ProjectStage', stageFields, { orderBy: ['sequence'] }),
  ...auto('projectmilestone', 'ProjectMilestone', milestoneFields, {
    orderBy: ['projectId', 'sequence'],
    filters: [
      { id: 'pending',  name: 'Pending',   domain: [['state', '=', 'pending']] },
      { id: 'overdue',  name: 'Overdue',   domain: [['state', '=', 'pending'], ['dueDate', '<', '__today__']] },
      { id: 'completed',name: 'Completed', domain: [['state', '=', 'completed']] },
      { id: 'billable', name: 'Billable',  domain: [['isBillable', '=', true]] },
    ],
    actions: ['ms_complete', 'ms_cancel'],
    listActions: ['ms_complete'],
    kanban: { groupBy: 'state', cardFields: ['name', 'projectId', 'dueDate', 'billableAmount', 'assigneeId'], subtitle: 'projectId' },
  }),
  ...auto('projectmember', 'ProjectMember', memberFields, {
    orderBy: ['projectId'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
      { id: 'managers', name: 'Managers', domain: [['role', '=', 'manager']] },
    ],
  }),
  ...auto('projecttask', 'ProjectTask', taskFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',    name: 'My tasks', domain: [['assigneeId', '=', '__current_user__']] },
      { id: 'todo',    name: 'To do',    domain: [['state', '=', 'todo']] },
      { id: 'doing',   name: 'In progress', domain: [['state', '=', 'in_progress']] },
      { id: 'review',  name: 'In review',domain: [['state', '=', 'in_review']] },
      { id: 'blocked', name: 'Blocked',  domain: [['state', '=', 'blocked']] },
      { id: 'done',    name: 'Done',     domain: [['state', '=', 'done']] },
      { id: 'overdue', name: 'Overdue',  domain: [['state', 'not in', ['done', 'cancelled']], ['dueDate', '<', '__today__']] },
      { id: 'urgent',  name: 'Urgent',   domain: [['priority', '=', 'urgent']] },
    ],
    actions: ['task_start', 'task_review', 'task_block', 'task_complete', 'task_cancel'],
    listActions: ['task_start', 'task_complete'],
    kanban: { groupBy: 'state', cardFields: ['name', 'projectId', 'assigneeId', 'dueDate', 'priority'], subtitle: 'projectId', colorField: 'priority' },
  }),

  // ─── Sprint ────────────────────────────────────────────────────────
  ...auto('projectsprint', 'ProjectSprint', {
    projectId:        { type: 'many2one', string: 'Project', reference: 'projects' },
    code:             { type: 'string',   string: 'Code' },
    name:             { type: 'string',   string: 'Name' },
    goal:             { type: 'string',   string: 'Goal' },
    state:            { type: 'enum',     string: 'State' },
    startDate:        { type: 'date',     string: 'Start' },
    endDate:          { type: 'date',     string: 'End' },
    plannedPoints:    { type: 'decimal',  string: 'Planned pts' },
    completedPoints:  { type: 'decimal',  string: 'Done pts',     readonly: true },
    plannedHours:     { type: 'decimal',  string: 'Planned hrs' },
    actualHours:      { type: 'decimal',  string: 'Actual hrs',    readonly: true },
    taskCount:        { type: 'integer',  string: 'Tasks',         readonly: true },
    completedTaskCount:{ type: 'integer', string: 'Done',          readonly: true },
    demoUrl:          { type: 'url',      string: 'Demo URL' },
    retrospectiveNotes:{ type: 'text',    string: 'Retro notes' },
    description:      { type: 'text',     string: 'Description' },
  }, {
    orderBy: ['projectId', 'sequence'],
    filters: [
      { id: 'active',    name: 'Active',    domain: [['state', '=', 'active']] },
      { id: 'planning',  name: 'Planning',  domain: [['state', '=', 'planning']] },
      { id: 'review',    name: 'Review',    domain: [['state', '=', 'review']] },
      { id: 'completed', name: 'Completed', domain: [['state', '=', 'completed']] },
    ],
    actions: ['sprint_start', 'sprint_review', 'sprint_complete', 'sprint_cancel'],
    listActions: ['sprint_start', 'sprint_complete'],
    kanban: { groupBy: 'state', cardFields: ['code', 'name', 'projectId', 'plannedPoints', 'completedPoints', 'endDate'], subtitle: 'projectId' },
  }),

  // ─── Task Dependency ───────────────────────────────────────────────
  ...auto('projecttaskdep', 'ProjectTaskDependency', {
    predecessorId: { type: 'many2one', string: 'Predecessor', reference: 'project_tasks' },
    successorId:   { type: 'many2one', string: 'Successor',   reference: 'project_tasks' },
    kind:          { type: 'enum',     string: 'Kind' },
    lagDays:       { type: 'integer',  string: 'Lag days' },
    isHard:        { type: 'boolean',  string: 'Hard' },
    notes:         { type: 'text',     string: 'Notes' },
  }, { orderBy: ['predecessorId'] }),

  // ─── Risk Register ─────────────────────────────────────────────────
  ...auto('projectrisk', 'ProjectRisk', {
    projectId:       { type: 'many2one', string: 'Project', reference: 'projects' },
    name:            { type: 'string',   string: 'Name' },
    category:        { type: 'enum',     string: 'Category' },
    probability:     { type: 'enum',     string: 'Probability' },
    impact:          { type: 'enum',     string: 'Impact' },
    exposureScore:   { type: 'integer',  string: 'Exposure',   readonly: true },
    responseStrategy:{ type: 'enum',     string: 'Strategy' },
    state:           { type: 'enum',     string: 'State' },
    ownerId:         { type: 'many2one', string: 'Owner',      reference: 'users' },
    identifiedById:  { type: 'many2one', string: 'Identified by', reference: 'users' },
    identifiedAt:    { type: 'date',     string: 'Identified at' },
    nextReviewAt:    { type: 'date',     string: 'Next review' },
    occurredAt:      { type: 'datetime', string: 'Occurred at', readonly: true },
    closedAt:        { type: 'datetime', string: 'Closed at',   readonly: true },
    estimatedImpactAmount: { type: 'decimal', string: 'Est. impact $' },
    actualImpactAmount:    { type: 'decimal', string: 'Actual impact $' },
    currencyId:      { type: 'many2one', string: 'Currency', reference: 'currencies' },
    mitigationPlan:  { type: 'text',     string: 'Mitigation' },
    contingencyPlan: { type: 'text',     string: 'Contingency' },
    description:     { type: 'text',     string: 'Description' },
    tags:            { type: 'tags',     string: 'Tags' },
    notes:           { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-exposureScore', 'identifiedAt'],
    filters: [
      { id: 'open',     name: 'Open',         domain: [['state', 'not in', ['closed', 'mitigated']]] },
      { id: 'high',     name: 'High exposure', domain: [['exposureScore', '>=', 15]] },
      { id: 'occurred', name: 'Occurred',     domain: [['state', '=', 'occurred']] },
      { id: 'mine',     name: 'My risks',     domain: [['ownerId', '=', '__current_user__']] },
    ],
    actions: ['risk_occurred', 'risk_mitigate', 'risk_close'],
    listActions: ['risk_mitigate', 'risk_close'],
    kanban: { groupBy: 'state', cardFields: ['name', 'projectId', 'probability', 'impact', 'ownerId', 'exposureScore'], subtitle: 'projectId', colorField: 'exposureScore' },
  }),

  // ─── Document ──────────────────────────────────────────────────────
  ...auto('projectdoc', 'ProjectDocument', {
    projectId:    { type: 'many2one', string: 'Project',  reference: 'projects' },
    taskId:       { type: 'many2one', string: 'Task',     reference: 'project_tasks' },
    milestoneId:  { type: 'many2one', string: 'Milestone', reference: 'project_milestones' },
    name:         { type: 'string',   string: 'Name' },
    kind:         { type: 'enum',     string: 'Kind' },
    url:          { type: 'url',      string: 'URL' },
    mimeType:     { type: 'string',   string: 'MIME type' },
    fileSizeBytes:{ type: 'integer',  string: 'Size' },
    sourceSystem: { type: 'string',   string: 'Source' },
    version:      { type: 'string',   string: 'Version' },
    isLatest:     { type: 'boolean',  string: 'Latest' },
    isClientFacing:{ type: 'boolean', string: 'Client-facing' },
    isInternalOnly:{ type: 'boolean', string: 'Internal only' },
    isApproved:   { type: 'boolean',  string: 'Approved' },
    approvedById: { type: 'many2one', string: 'Approved by', reference: 'users' },
    approvedAt:   { type: 'datetime', string: 'Approved at', readonly: true },
    uploadedById: { type: 'many2one', string: 'Uploaded by', reference: 'users' },
    tags:         { type: 'tags',     string: 'Tags' },
    description:  { type: 'text',     string: 'Description' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'latest',       name: 'Latest',         domain: [['isLatest', '=', true]] },
      { id: 'approved',     name: 'Approved',       domain: [['isApproved', '=', true]] },
      { id: 'client_facing',name: 'Client-facing',  domain: [['isClientFacing', '=', true]] },
    ],
  }),

  // ─── Expense ───────────────────────────────────────────────────────
  ...auto('projectexpense', 'ProjectExpense', {
    projectId:    { type: 'many2one', string: 'Project',  reference: 'projects' },
    taskId:       { type: 'many2one', string: 'Task',     reference: 'project_tasks' },
    name:         { type: 'string',   string: 'Name' },
    expenseDate:  { type: 'date',     string: 'Date' },
    category:     { type: 'enum',     string: 'Category' },
    amount:       { type: 'decimal',  string: 'Amount' },
    taxAmount:    { type: 'decimal',  string: 'Tax' },
    totalAmount:  { type: 'decimal',  string: 'Total',    readonly: true },
    currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },
    paymentMethod:{ type: 'enum',     string: 'Method' },
    vendorId:     { type: 'many2one', string: 'Vendor',   reference: 'contacts' },
    receiptUrl:   { type: 'url',      string: 'Receipt' },
    isBillable:   { type: 'boolean',  string: 'Billable' },
    billableAmount:{ type: 'decimal', string: 'Billable $' },
    invoiceId:    { type: 'many2one', string: 'Invoice',  reference: 'acc_invoices', readonly: true },
    invoiceLineId:{ type: 'many2one', string: 'Invoice line', reference: 'acc_invoice_lines', readonly: true },
    state:        { type: 'enum',     string: 'State' },
    submittedById:{ type: 'many2one', string: 'Submitted by', reference: 'users' },
    submittedAt:  { type: 'datetime', string: 'Submitted at', readonly: true },
    approvedById: { type: 'many2one', string: 'Approved by',  reference: 'users' },
    approvedAt:   { type: 'datetime', string: 'Approved at',  readonly: true },
    reimbursedAt: { type: 'datetime', string: 'Reimbursed at', readonly: true },
    rejectedReason:{ type: 'text',    string: 'Rejected reason' },
    description:  { type: 'text',     string: 'Description' },
    notes:        { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-expenseDate'],
    filters: [
      { id: 'mine',      name: 'My expenses',  domain: [['submittedById', '=', '__current_user__']] },
      { id: 'pending',   name: 'Pending',      domain: [['state', '=', 'submitted']] },
      { id: 'approved',  name: 'Approved',     domain: [['state', '=', 'approved']] },
      { id: 'reimbursed',name: 'Reimbursed',   domain: [['state', '=', 'reimbursed']] },
      { id: 'billable',  name: 'Billable',     domain: [['isBillable', '=', true]] },
    ],
    actions: ['exp_submit', 'exp_approve', 'exp_reject', 'exp_reimburse', 'exp_cancel'],
    listActions: ['exp_submit', 'exp_approve', 'exp_reimburse'],
    kanban: { groupBy: 'state', cardFields: ['name', 'projectId', 'submittedById', 'totalAmount', 'expenseDate'], subtitle: 'projectId' },
  }),

  // ─── Tag ───────────────────────────────────────────────────────────
  ...auto('projecttag', 'ProjectTag', {
    code:      { type: 'string',   string: 'Code' },
    name:      { type: 'string',   string: 'Name' },
    color:     { type: 'color',    string: 'Color' },
    icon:      { type: 'string',   string: 'Icon' },
    projectId: { type: 'many2one', string: 'Project (scope)', reference: 'projects' },
    sequence:  { type: 'integer',  string: 'Seq' },
    isActive:  { type: 'boolean',  string: 'Active' },
    description: { type: 'text',   string: 'Description' },
  }, { orderBy: ['sequence', 'name'] }),

  // ─── Update (status report) ────────────────────────────────────────
  ...auto('projectupdate', 'ProjectUpdate', {
    projectId:           { type: 'many2one', string: 'Project', reference: 'projects' },
    name:                { type: 'string',   string: 'Title' },
    updateDate:          { type: 'date',     string: 'Date' },
    status:              { type: 'enum',     string: 'Status' },
    progressPercent:     { type: 'decimal',  string: 'Progress %' },
    summary:             { type: 'text',     string: 'Summary' },
    highlights:          { type: 'text',     string: 'Highlights' },
    blockers:            { type: 'text',     string: 'Blockers' },
    nextSteps:           { type: 'text',     string: 'Next steps' },
    askOfClient:         { type: 'text',     string: 'Ask of client' },
    spentAmount:         { type: 'decimal',  string: 'Spent' },
    budgetAmount:        { type: 'decimal',  string: 'Budget' },
    hoursLogged:         { type: 'decimal',  string: 'Hours logged' },
    completedTaskCount:  { type: 'integer',  string: 'Tasks done',   readonly: true },
    openTaskCount:       { type: 'integer',  string: 'Tasks open',   readonly: true },
    overdueTaskCount:    { type: 'integer',  string: 'Overdue',      readonly: true },
    openRiskCount:       { type: 'integer',  string: 'Open risks',   readonly: true },
    visibleToClient:     { type: 'boolean',  string: 'Client-visible' },
    isPublished:         { type: 'boolean',  string: 'Published', readonly: true },
    publishedAt:         { type: 'datetime', string: 'Published at', readonly: true },
    sentEmailAt:         { type: 'datetime', string: 'Emailed at',   readonly: true },
    authorId:            { type: 'many2one', string: 'Author', reference: 'users' },
  }, {
    orderBy: ['-updateDate'],
    filters: [
      { id: 'recent',     name: 'Recent (30d)', domain: [['updateDate', '>=', '__days_ago_30__']] },
      { id: 'on_track',   name: 'On track',     domain: [['status', '=', 'on_track']] },
      { id: 'at_risk',    name: 'At risk',      domain: [['status', '=', 'at_risk']] },
      { id: 'off_track',  name: 'Off track',    domain: [['status', '=', 'off_track']] },
      { id: 'unpublished',name: 'Unpublished',  domain: [['isPublished', '=', false]] },
    ],
    actions: ['upd_publish', 'upd_email'],
    listActions: ['upd_publish'],
    kanban: { groupBy: 'status', cardFields: ['name', 'projectId', 'updateDate', 'progressPercent', 'authorId'], subtitle: 'projectId', colorField: 'status' },
  }),

  // ─── Recurrence ────────────────────────────────────────────────────
  ...auto('projectrecurrence', 'ProjectTaskRecurrence', {
    name:           { type: 'string',   string: 'Name' },
    templateTaskId: { type: 'many2one', string: 'Template task', reference: 'project_tasks' },
    intervalValue:  { type: 'integer',  string: 'Every' },
    intervalUnit:   { type: 'enum',     string: 'Unit' },
    weekdays:       { type: 'tags',     string: 'Weekdays' },
    monthDay:       { type: 'integer',  string: 'Day of month' },
    monthOrdinal:   { type: 'enum',     string: 'Ordinal' },
    endKind:        { type: 'enum',     string: 'Ends' },
    endDate:        { type: 'date',     string: 'End date' },
    maxOccurrences: { type: 'integer',  string: 'Max occurrences' },
    occurrenceCount:{ type: 'integer',  string: 'Created so far', readonly: true },
    lastGeneratedAt:{ type: 'datetime', string: 'Last generated', readonly: true },
    nextDueAt:      { type: 'datetime', string: 'Next due',       readonly: true },
    isActive:       { type: 'boolean',  string: 'Active' },
    description:    { type: 'text',     string: 'Description' },
  }, { orderBy: ['nextDueAt'] }),

  // ─── Personal Stage ───────────────────────────────────────────────
  ...auto('projectpersonalstage', 'ProjectPersonalStage', {
    userId:   { type: 'many2one', string: 'User', reference: 'users' },
    name:     { type: 'string',   string: 'Name' },
    color:    { type: 'color',    string: 'Color' },
    icon:     { type: 'string',   string: 'Icon' },
    sequence: { type: 'integer',  string: 'Seq' },
    isFold:   { type: 'boolean',  string: 'Folded' },
  }, { orderBy: ['userId', 'sequence'] }),

  // ─── Collaborator ──────────────────────────────────────────────────
  ...auto('projectcollaborator', 'ProjectCollaborator', {
    projectId:    { type: 'many2one', string: 'Project',  reference: 'projects' },
    userId:       { type: 'many2one', string: 'User',     reference: 'users' },
    contactId:    { type: 'many2one', string: 'Contact',  reference: 'contacts' },
    email:        { type: 'email',    string: 'Email' },
    accessLevel:  { type: 'enum',     string: 'Access' },
    canSeeTasks:       { type: 'boolean', string: 'Tasks' },
    canSeeMilestones:  { type: 'boolean', string: 'Milestones' },
    canSeeDocuments:   { type: 'boolean', string: 'Docs' },
    canSeeRisks:       { type: 'boolean', string: 'Risks' },
    canSeeBudget:      { type: 'boolean', string: 'Budget' },
    canSeeTimesheets:  { type: 'boolean', string: 'Time' },
    canSeeInvoices:    { type: 'boolean', string: 'Invoices' },
    canSeeTeam:        { type: 'boolean', string: 'Team' },
    canComment:        { type: 'boolean', string: 'Comment' },
    canUploadDocuments:{ type: 'boolean', string: 'Upload' },
    canApproveDocs:    { type: 'boolean', string: 'Approve docs' },
    label:        { type: 'string',   string: 'Label' },
    invitedById:  { type: 'many2one', string: 'Invited by', reference: 'users' },
    invitedAt:    { type: 'datetime', string: 'Invited at',  readonly: true },
    acceptedAt:   { type: 'datetime', string: 'Accepted at', readonly: true },
    revokedAt:    { type: 'datetime', string: 'Revoked at',  readonly: true },
    lastSeenAt:   { type: 'datetime', string: 'Last seen',   readonly: true },
    notes:        { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['projectId', 'invitedAt'],
    filters: [
      { id: 'active',  name: 'Active',  domain: [['revokedAt', '=', null]] },
      { id: 'pending', name: 'Pending', domain: [['acceptedAt', '=', null], ['revokedAt', '=', null]] },
      { id: 'revoked', name: 'Revoked', domain: [['revokedAt', '!=', null]] },
    ],
  }),

  // ─── Template ──────────────────────────────────────────────────────
  ...auto('projecttemplate', 'ProjectTemplate', {
    code:        { type: 'string',   string: 'Code' },
    name:        { type: 'string',   string: 'Name' },
    description: { type: 'text',     string: 'Description' },
    industry:    { type: 'enum',     string: 'Industry' },
    category:    { type: 'enum',     string: 'Category' },
    icon:        { type: 'string',   string: 'Icon' },
    color:       { type: 'color',    string: 'Color' },
    coverImageUrl: { type: 'url',    string: 'Cover image' },
    defaultBillingType: { type: 'enum',    string: 'Billing' },
    defaultDurationDays:{ type: 'integer', string: 'Duration (days)' },
    defaultBudgetAmount:{ type: 'decimal', string: 'Budget' },
    milestoneCount: { type: 'integer', string: 'Milestones', readonly: true },
    taskCount:      { type: 'integer', string: 'Tasks',      readonly: true },
    usageCount:     { type: 'integer', string: 'Used',       readonly: true },
    isPublic:    { type: 'boolean',  string: 'Public' },
    isFeatured:  { type: 'boolean',  string: 'Featured' },
    isActive:    { type: 'boolean',  string: 'Active' },
    tags:        { type: 'tags',     string: 'Tags' },
    sequence:    { type: 'integer',  string: 'Seq' },
    propertiesSchema: { type: 'json', string: 'Properties schema' },
  }, {
    orderBy: ['sequence', 'name'],
    filters: [
      { id: 'featured', name: 'Featured', domain: [['isFeatured', '=', true]] },
      { id: 'software', name: 'Software', domain: [['industry', '=', 'software']] },
      { id: 'design',   name: 'Design',   domain: [['industry', '=', 'design_agency']] },
      { id: 'marketing',name: 'Marketing',domain: [['industry', '=', 'marketing']] },
      { id: 'construction', name: 'Construction', domain: [['industry', '=', 'construction']] },
      { id: 'agile',    name: 'Agile',    domain: [['category', '=', 'agile']] },
    ],
    actions: ['tpl_instantiate'],
    listActions: ['tpl_instantiate'],
    kanban: { groupBy: 'industry', cardFields: ['name', 'description', 'defaultDurationDays', 'milestoneCount', 'taskCount', 'usageCount'], subtitle: 'category', colorField: 'industry', header: 'name' },
  }),

  // ─── Template Milestone ────────────────────────────────────────────
  ...auto('projecttemplatemilestone', 'ProjectTemplateMilestone', {
    templateId:      { type: 'many2one', string: 'Template', reference: 'project_templates' },
    name:            { type: 'string',   string: 'Name' },
    offsetDays:      { type: 'integer',  string: 'Offset (days)' },
    isBillable:      { type: 'boolean',  string: 'Billable' },
    billablePercent: { type: 'decimal',  string: 'Billable %' },
    color:           { type: 'color',    string: 'Color' },
    icon:            { type: 'string',   string: 'Icon' },
    sequence:        { type: 'integer',  string: 'Seq' },
    description:     { type: 'text',     string: 'Description' },
  }, { orderBy: ['templateId', 'sequence'] }),

  // ─── Template Task ─────────────────────────────────────────────────
  ...auto('projecttemplatetask', 'ProjectTemplateTask', {
    templateId:          { type: 'many2one', string: 'Template',     reference: 'project_templates' },
    parentTemplateTaskId:{ type: 'many2one', string: 'Parent task',  reference: 'project_template_tasks' },
    templateMilestoneId: { type: 'many2one', string: 'Milestone',    reference: 'project_template_milestones' },
    name:                { type: 'string',   string: 'Name' },
    offsetStartDays:     { type: 'integer',  string: 'Start offset (days)' },
    offsetDueDays:       { type: 'integer',  string: 'Due offset (days)' },
    estimatedHours:      { type: 'decimal',  string: 'Est. hours' },
    storyPoints:         { type: 'decimal',  string: 'Story points' },
    priority:            { type: 'enum',     string: 'Priority' },
    activityType:        { type: 'string',   string: 'Activity' },
    assigneeRole:        { type: 'string',   string: 'Assignee role' },
    color:               { type: 'color',    string: 'Color' },
    sequence:            { type: 'integer',  string: 'Seq' },
    tags:                { type: 'tags',     string: 'Tags' },
    checklist:           { type: 'json',     string: 'Checklist' },
    description:         { type: 'text',     string: 'Description' },
  }, { orderBy: ['templateId', 'sequence'] }),

  // ─── Budget ────────────────────────────────────────────────────────
  ...auto('projectbudget', 'ProjectBudget', {
    projectId:     { type: 'many2one', string: 'Project', reference: 'projects' },
    name:          { type: 'string',   string: 'Name' },
    code:          { type: 'string',   string: 'Code' },
    periodKind:    { type: 'enum',     string: 'Period kind' },
    periodStart:   { type: 'date',     string: 'From' },
    periodEnd:     { type: 'date',     string: 'To' },
    plannedAmount: { type: 'decimal',  string: 'Planned' },
    actualAmount:  { type: 'decimal',  string: 'Actual',     readonly: true },
    committedAmount:{ type: 'decimal', string: 'Committed',  readonly: true },
    remainingAmount:{ type: 'decimal', string: 'Remaining',  readonly: true },
    variancePercent:{ type: 'decimal', string: 'Variance %', readonly: true },
    currencyId:    { type: 'many2one', string: 'Currency', reference: 'currencies' },
    state:         { type: 'enum',     string: 'State' },
    approvedById:  { type: 'many2one', string: 'Approved by', reference: 'users' },
    approvedAt:    { type: 'datetime', string: 'Approved at', readonly: true },
    alertThresholdPercent: { type: 'decimal', string: 'Alert threshold %' },
    isOverBudget:  { type: 'boolean',  string: 'Over budget',  readonly: true },
    alertedAt:     { type: 'datetime', string: 'Alerted at',   readonly: true },
    notes:         { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'active',     name: 'Active',     domain: [['state', '=', 'active']] },
      { id: 'over_budget',name: 'Over budget',domain: [['isOverBudget', '=', true]] },
      { id: 'draft',      name: 'Draft',      domain: [['state', '=', 'draft']] },
      { id: 'closed',     name: 'Closed',     domain: [['state', '=', 'closed']] },
    ],
    actions: ['bud_approve', 'bud_activate', 'bud_close'],
    listActions: ['bud_approve', 'bud_activate'],
  }),

  // ─── Budget Line ───────────────────────────────────────────────────
  ...auto('projectbudgetline', 'ProjectBudgetLine', {
    budgetId:         { type: 'many2one', string: 'Budget',  reference: 'project_budgets' },
    category:         { type: 'enum',     string: 'Category' },
    glAccountId:      { type: 'many2one', string: 'GL account', reference: 'acc_accounts' },
    analyticAccountId:{ type: 'many2one', string: 'Analytic',   reference: 'acc_analytic_accounts' },
    name:             { type: 'string',   string: 'Name' },
    plannedAmount:    { type: 'decimal',  string: 'Planned' },
    actualAmount:     { type: 'decimal',  string: 'Actual',     readonly: true },
    committedAmount:  { type: 'decimal',  string: 'Committed',  readonly: true },
    remainingAmount:  { type: 'decimal',  string: 'Remaining',  readonly: true },
    sequence:         { type: 'integer',  string: 'Seq' },
    description:      { type: 'text',     string: 'Description' },
  }, { orderBy: ['budgetId', 'sequence'] }),

  // ─── Task Comment ──────────────────────────────────────────────────
  ...auto('projecttaskcomment', 'ProjectTaskComment', {
    taskId:          { type: 'many2one', string: 'Task',    reference: 'project_tasks' },
    parentCommentId: { type: 'many2one', string: 'Parent',  reference: 'project_task_comments' },
    body:            { type: 'text',     string: 'Body' },
    bodyFormat:      { type: 'enum',     string: 'Format' },
    authorId:        { type: 'many2one', string: 'Author (user)',    reference: 'users' },
    authorContactId: { type: 'many2one', string: 'Author (contact)', reference: 'contacts' },
    isClientVisible: { type: 'boolean',  string: 'Client-visible' },
    isPinned:        { type: 'boolean',  string: 'Pinned' },
    isResolved:      { type: 'boolean',  string: 'Resolved' },
    mentionedUserIds:{ type: 'json',     string: 'Mentions' },
    attachmentUrls:  { type: 'json',     string: 'Attachments' },
    reactionCounts:  { type: 'json',     string: 'Reactions',   readonly: true },
    editedAt:        { type: 'datetime', string: 'Edited at',   readonly: true },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'unresolved',  name: 'Unresolved',  domain: [['isResolved', '=', false]] },
      { id: 'pinned',      name: 'Pinned',      domain: [['isPinned', '=', true]] },
      { id: 'client_visible', name: 'Client-visible', domain: [['isClientVisible', '=', true]] },
    ],
    actions: ['cmt_resolve', 'cmt_pin'],
    listActions: ['cmt_resolve'],
  }),

  // ─── Task Watcher ──────────────────────────────────────────────────
  ...auto('projecttaskwatcher', 'ProjectTaskWatcher', {
    taskId:    { type: 'many2one', string: 'Task',    reference: 'project_tasks' },
    userId:    { type: 'many2one', string: 'User',    reference: 'users' },
    contactId: { type: 'many2one', string: 'Contact', reference: 'contacts' },
    reason:    { type: 'enum',     string: 'Reason' },
    notifyOnStatus:    { type: 'boolean', string: 'Status' },
    notifyOnComment:   { type: 'boolean', string: 'Comments' },
    notifyOnAttachment:{ type: 'boolean', string: 'Attachments' },
    notifyOnDueDate:   { type: 'boolean', string: 'Due date' },
    isMuted:   { type: 'boolean',  string: 'Muted' },
  }, { orderBy: ['taskId'] }),
]
