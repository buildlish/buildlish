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
      id: `${id}.list`, name: id, model, type: 'list', module: 'timesheets', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'timesheets', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'timesheets', is_default: false,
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

export const allViews = [
  // ─── Time Entry ────────────────────────────────────────────────────
  ...auto('timeentry', 'TimeEntry', {
    entryDate:     { type: 'date',     string: 'Date' },
    userId:        { type: 'many2one', string: 'User',     reference: 'users' },
    projectId:     { type: 'many2one', string: 'Project',  reference: 'projects' },
    taskId:        { type: 'many2one', string: 'Task',     reference: 'project_tasks' },
    milestoneId:   { type: 'many2one', string: 'Milestone',reference: 'project_milestones' },
    sprintId:      { type: 'many2one', string: 'Sprint',   reference: 'project_sprints' },
    description:   { type: 'string',   string: 'Description' },
    hours:         { type: 'decimal',  string: 'Hours' },
    startedAt:     { type: 'datetime', string: 'Started at' },
    endedAt:       { type: 'datetime', string: 'Ended at' },
    activityType:  { type: 'enum',     string: 'Activity' },
    isBillable:    { type: 'boolean',  string: 'Billable' },
    hourlyRate:    { type: 'decimal',  string: 'Rate' },
    billableAmount:{ type: 'decimal',  string: 'Billable $', readonly: true },
    currencyId:    { type: 'many2one', string: 'Currency', reference: 'currencies' },
    state:         { type: 'enum',     string: 'State' },
    timesheetId:   { type: 'many2one', string: 'Timesheet', reference: 'ts_timesheets' },
    source:        { type: 'enum',     string: 'Source' },
    invoiceLineId: { type: 'many2one', string: 'Invoice line', reference: 'acc_invoice_lines', readonly: true },
    invoicedAt:    { type: 'datetime', string: 'Invoiced at',  readonly: true },
    submittedAt:   { type: 'datetime', string: 'Submitted at', readonly: true },
    approvedById:  { type: 'many2one', string: 'Approved by',  reference: 'users' },
    approvedAt:    { type: 'datetime', string: 'Approved at',  readonly: true },
    rejectedReason:{ type: 'text',     string: 'Rejected reason' },
    aiClassified:  { type: 'boolean',  string: 'AI classified', readonly: true },
    aiConfidence:  { type: 'decimal',  string: 'AI confidence', readonly: true },
    tags:          { type: 'tags',     string: 'Tags' },
    notes:         { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-entryDate', '-createdAt'],
    filters: [
      { id: 'mine',     name: 'My entries',  domain: [['userId', '=', '__current_user__']] },
      { id: 'today',    name: 'Today',       domain: [['entryDate', '=', '__today__']] },
      { id: 'thisweek', name: 'This week',   domain: [['entryDate', '>=', '__week_start__']] },
      { id: 'draft',    name: 'Draft',       domain: [['state', '=', 'draft']] },
      { id: 'submitted',name: 'Submitted',   domain: [['state', '=', 'submitted']] },
      { id: 'approved', name: 'Approved',    domain: [['state', '=', 'approved']] },
      { id: 'billable', name: 'Billable',    domain: [['isBillable', '=', true]] },
      { id: 'to_invoice', name: 'To invoice',domain: [['isBillable', '=', true], ['state', '=', 'approved'], ['invoiceLineId', '=', null]] },
    ],
    actions: ['te_submit', 'te_approve', 'te_reject'],
    listActions: ['te_submit', 'te_approve'],
    kanban: { groupBy: 'state', cardFields: ['description', 'userId', 'projectId', 'hours', 'entryDate'], subtitle: 'projectId' },
  }),

  // ─── Timesheet (weekly approval) ──────────────────────────────────
  ...auto('timesheet', 'Timesheet', {
    name:               { type: 'string',   string: 'Name' },
    userId:             { type: 'many2one', string: 'User',    reference: 'users' },
    managerId:          { type: 'many2one', string: 'Manager', reference: 'users' },
    periodKind:         { type: 'enum',     string: 'Period kind' },
    periodStart:        { type: 'date',     string: 'From' },
    periodEnd:          { type: 'date',     string: 'To' },
    isoWeek:            { type: 'integer',  string: 'ISO week' },
    state:              { type: 'enum',     string: 'State' },
    totalHours:         { type: 'decimal',  string: 'Total hrs',     readonly: true },
    billableHours:      { type: 'decimal',  string: 'Billable hrs',  readonly: true },
    nonBillableHours:   { type: 'decimal',  string: 'Non-billable',  readonly: true },
    overtimeHours:      { type: 'decimal',  string: 'Overtime',      readonly: true },
    leaveHours:         { type: 'decimal',  string: 'Leave',         readonly: true },
    capacityHours:      { type: 'decimal',  string: 'Capacity' },
    utilizationPercent: { type: 'decimal',  string: 'Utilization %', readonly: true },
    entryCount:         { type: 'integer',  string: 'Entries',       readonly: true },
    submittedAt:        { type: 'datetime', string: 'Submitted at',  readonly: true },
    approvedAt:         { type: 'datetime', string: 'Approved at',   readonly: true },
    approvedById:       { type: 'many2one', string: 'Approved by',   reference: 'users' },
    rejectedReason:     { type: 'text',     string: 'Rejected reason' },
    reminderCount:      { type: 'integer',  string: 'Reminders',     readonly: true },
    notes:              { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'mine',      name: 'My timesheets', domain: [['userId', '=', '__current_user__']] },
      { id: 'pending',   name: 'Pending approval', domain: [['state', '=', 'submitted']] },
      { id: 'approved',  name: 'Approved',     domain: [['state', '=', 'approved']] },
      { id: 'overdue',   name: 'Overdue',      domain: [['state', '=', 'draft'], ['periodEnd', '<', '__today__']] },
      { id: 'under_target', name: 'Under target', domain: [['utilizationPercent', '<', 80]] },
    ],
    smartButtons: [
      { label: 'Time entries', icon: 'list', model: 'ts_time_entries', domain: [['timesheetId', '=', '{id}']] },
    ],
    actions: ['ts_submit', 'ts_approve', 'ts_reject', 'ts_reopen'],
    listActions: ['ts_submit', 'ts_approve'],
    kanban: { groupBy: 'state', cardFields: ['name', 'userId', 'periodStart', 'totalHours', 'utilizationPercent'], subtitle: 'userId' },
  }),

  // ─── Timer (live stopwatch) ───────────────────────────────────────
  ...auto('timer', 'Timer', {
    userId:       { type: 'many2one', string: 'User',     reference: 'users' },
    projectId:    { type: 'many2one', string: 'Project',  reference: 'projects' },
    taskId:       { type: 'many2one', string: 'Task',     reference: 'project_tasks' },
    description:  { type: 'string',   string: 'Description' },
    activityType: { type: 'string',   string: 'Activity' },
    state:        { type: 'enum',     string: 'State' },
    startedAt:    { type: 'datetime', string: 'Started at' },
    pausedAt:     { type: 'datetime', string: 'Paused at',  readonly: true },
    stoppedAt:    { type: 'datetime', string: 'Stopped at', readonly: true },
    accumulatedSeconds: { type: 'integer', string: 'Elapsed (s)', readonly: true },
    isBillable:   { type: 'boolean',  string: 'Billable' },
    deviceLabel:  { type: 'string',   string: 'Device' },
    committedTimeEntryId: { type: 'many2one', string: 'Time entry', reference: 'ts_time_entries', readonly: true },
    notes:        { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-startedAt'],
    filters: [
      { id: 'running',  name: 'Running', domain: [['state', '=', 'running']] },
      { id: 'mine',     name: 'My timers', domain: [['userId', '=', '__current_user__']] },
      { id: 'paused',   name: 'Paused',  domain: [['state', '=', 'paused']] },
      { id: 'stopped',  name: 'Stopped', domain: [['state', '=', 'stopped']] },
    ],
    actions: ['timer_pause', 'timer_resume', 'timer_stop'],
    listActions: ['timer_pause', 'timer_stop'],
    kanban: { groupBy: 'state', cardFields: ['description', 'userId', 'projectId', 'taskId', 'accumulatedSeconds'], subtitle: 'projectId' },
  }),

  // ─── Leave Type ────────────────────────────────────────────────────
  ...auto('leavetype', 'LeaveType', {
    code:               { type: 'string',  string: 'Code' },
    name:               { type: 'string',  string: 'Name' },
    icon:               { type: 'string',  string: 'Icon' },
    color:              { type: 'color',   string: 'Color' },
    accrualKind:        { type: 'enum',    string: 'Accrual' },
    annualDays:         { type: 'decimal', string: 'Annual days' },
    maxBalanceDays:     { type: 'decimal', string: 'Max balance' },
    carryoverDays:      { type: 'decimal', string: 'Carry-over' },
    accrualStartsAfterMonths: { type: 'integer', string: 'Accrue after (mo)' },
    isPaid:             { type: 'boolean', string: 'Paid' },
    requiresApproval:   { type: 'boolean', string: 'Requires approval' },
    requiresAttachment: { type: 'boolean', string: 'Requires attachment' },
    minNoticeDays:      { type: 'integer', string: 'Min notice (days)' },
    countsAsWorked:     { type: 'boolean', string: 'Counts as worked' },
    affectsPayroll:     { type: 'boolean', string: 'Affects payroll' },
    countryCode:        { type: 'string',  string: 'Country code' },
    sequence:           { type: 'integer', string: 'Seq' },
    isActive:           { type: 'boolean', string: 'Active' },
    description:        { type: 'text',    string: 'Description' },
  }, { orderBy: ['sequence', 'code'] }),

  // ─── Leave Request ─────────────────────────────────────────────────
  ...auto('leaverequest', 'LeaveRequest', {
    name:           { type: 'string',   string: 'Name' },
    userId:         { type: 'many2one', string: 'User',         reference: 'users' },
    leaveTypeId:    { type: 'many2one', string: 'Leave type',   reference: 'ts_leave_types' },
    managerId:      { type: 'many2one', string: 'Manager',      reference: 'users' },
    startDate:      { type: 'date',     string: 'From' },
    endDate:        { type: 'date',     string: 'To' },
    startHalfDay:   { type: 'boolean',  string: 'Start half-day' },
    endHalfDay:     { type: 'boolean',  string: 'End half-day' },
    totalDays:      { type: 'decimal',  string: 'Days' },
    totalHours:     { type: 'decimal',  string: 'Hours' },
    state:          { type: 'enum',     string: 'State' },
    reason:         { type: 'text',     string: 'Reason' },
    attachmentUrl:  { type: 'url',      string: 'Attachment' },
    delegateUserId: { type: 'many2one', string: 'Delegate',     reference: 'users' },
    submittedAt:    { type: 'datetime', string: 'Submitted at', readonly: true },
    approvedById:   { type: 'many2one', string: 'Approved by',  reference: 'users' },
    approvedAt:     { type: 'datetime', string: 'Approved at',  readonly: true },
    rejectedReason: { type: 'text',     string: 'Rejected reason' },
    notes:          { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'mine',     name: 'My requests',   domain: [['userId', '=', '__current_user__']] },
      { id: 'pending',  name: 'Pending',       domain: [['state', '=', 'submitted']] },
      { id: 'approved', name: 'Approved',      domain: [['state', '=', 'approved']] },
      { id: 'upcoming', name: 'Upcoming',      domain: [['startDate', '>=', '__today__'], ['state', 'in', ['submitted', 'approved']]] },
    ],
    actions: ['lr_submit', 'lr_approve', 'lr_reject', 'lr_cancel'],
    listActions: ['lr_approve', 'lr_reject'],
    kanban: { groupBy: 'state', cardFields: ['name', 'userId', 'leaveTypeId', 'startDate', 'endDate', 'totalDays'], subtitle: 'userId' },
  }),

  // ─── Holiday ───────────────────────────────────────────────────────
  ...auto('holiday', 'Holiday', {
    name:        { type: 'string',  string: 'Name' },
    date:        { type: 'date',    string: 'Date' },
    endDate:     { type: 'date',    string: 'End date' },
    kind:        { type: 'enum',    string: 'Kind' },
    countryCode: { type: 'string',  string: 'Country code' },
    countryId:   { type: 'many2one',string: 'Country', reference: 'countries' },
    branchId:    { type: 'many2one',string: 'Branch',  reference: 'branches' },
    departmentId:{ type: 'many2one',string: 'Department', reference: 'hr_departments' },
    isHalfDay:   { type: 'boolean', string: 'Half-day' },
    isPaid:      { type: 'boolean', string: 'Paid' },
    isMandatory: { type: 'boolean', string: 'Mandatory' },
    isRecurring: { type: 'boolean', string: 'Recurring' },
    recurrenceRule: { type: 'string', string: 'RRULE' },
    description: { type: 'text',    string: 'Description' },
    sequence:    { type: 'integer', string: 'Seq' },
    isActive:    { type: 'boolean', string: 'Active' },
  }, {
    orderBy: ['date'],
    filters: [
      { id: 'upcoming', name: 'Upcoming', domain: [['date', '>=', '__today__']] },
      { id: 'thisyear', name: 'This year', domain: [['date', '>=', '__year_start__'], ['date', '<=', '__year_end__']] },
      { id: 'public',   name: 'Public',   domain: [['kind', '=', 'public']] },
      { id: 'company',  name: 'Company',  domain: [['kind', '=', 'company']] },
    ],
  }),

  // ─── Capacity Allocation ───────────────────────────────────────────
  ...auto('capacity', 'CapacityAllocation', {
    userId:        { type: 'many2one', string: 'User',     reference: 'users' },
    projectId:     { type: 'many2one', string: 'Project',  reference: 'projects' },
    sprintId:      { type: 'many2one', string: 'Sprint',   reference: 'project_sprints' },
    taskId:        { type: 'many2one', string: 'Task',     reference: 'project_tasks' },
    periodStart:   { type: 'date',     string: 'From' },
    periodEnd:     { type: 'date',     string: 'To' },
    plannedHours:  { type: 'decimal',  string: 'Planned' },
    actualHours:   { type: 'decimal',  string: 'Actual',    readonly: true },
    remainingHours:{ type: 'decimal',  string: 'Remaining', readonly: true },
    allocationKind:{ type: 'enum',     string: 'Kind' },
    notes:         { type: 'text',     string: 'Notes' },
  }, {
    orderBy: ['userId', 'periodStart'],
    filters: [
      { id: 'committed',   name: 'Committed',   domain: [['allocationKind', '=', 'committed']] },
      { id: 'tentative',   name: 'Tentative',   domain: [['allocationKind', '=', 'tentative']] },
      { id: 'over_allocated', name: 'Over-allocated', domain: [['actualHours', '>', 'plannedHours']] },
    ],
  }),
]
