type FieldMap = Record<string, any>
type KanbanOpts = { groupBy: string; cardFields?: string[]; header?: string; subtitle?: string }
const auto = (id: string, model: string, cols: FieldMap, opts?: { orderBy?: string[]; filters?: any[]; actions?: string[]; kanban?: KanbanOpts }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.timesheets', is_default: true, definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, orderBy: opts?.orderBy ?? (cols.code ? ['code'] : ['-createdAt']), fields: cols, filters: opts?.filters } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.timesheets', is_default: true, definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, ...(opts?.actions ? { header: { actions: opts.actions } } : {}), fields: cols, layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] } } },
  ]
  if (opts?.kanban) {
    const k = opts.kanban; const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5); const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({ id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.timesheets', is_default: false, definition: { id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model, groupBy: k.groupBy, limit: 30, fields: kanbanCols, card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) } } })
  }
  return out
}

export const allHrmsTimesheetsViews = [
  ...auto('hrtsproj', 'TimesheetProject', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' }, projectKind: { type: 'enum', string: 'Kind' },
    clientName: { type: 'string', string: 'Client' }, departmentId: { type: 'many2one', string: 'Department', reference: 'hr_departments' },
    projectManagerEmployeeId: { type: 'many2one', string: 'PM', reference: 'hr_employees' },
    startDate: { type: 'date', string: 'Start' }, endDate: { type: 'date', string: 'End' },
    contractedHours: { type: 'decimal', string: 'Hours' }, budgetAmount: { type: 'decimal', string: 'Budget' }, budgetCurrency: { type: 'string', string: 'Curr' },
    defaultBillingRate: { type: 'decimal', string: 'Rate' }, isBillable: { type: 'boolean', string: 'Billable' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['state', 'name'],
    filters: [
      { id: 'active',   name: 'Active',   domain: [['state', '=', 'active']] },
      { id: 'billable', name: 'Billable', domain: [['isBillable', '=', true]] },
      { id: 'mine',     name: 'My PM',    domain: [['projectManagerEmployeeId', '=', '{me}']] },
    ],
    kanban: { groupBy: 'projectKind', cardFields: ['name', 'clientName', 'contractedHours', 'budgetAmount'], header: 'name', subtitle: 'clientName' },
  }),
  ...auto('hrtstask', 'TimesheetTask', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    projectId: { type: 'many2one', string: 'Project', reference: 'hr_timesheet_projects' },
    ownerEmployeeId: { type: 'many2one', string: 'Owner', reference: 'hr_employees' },
    startDate: { type: 'date', string: 'Start' }, dueDate: { type: 'date', string: 'Due' },
    estimatedHours: { type: 'decimal', string: 'Est' }, actualHours: { type: 'decimal', string: 'Actual', readonly: true },
    isBillable: { type: 'boolean', string: 'Billable' }, state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['projectId', 'sequence'],
    filters: [
      { id: 'mine',    name: 'Mine',        domain: [['ownerEmployeeId', '=', '{me}']] },
      { id: 'open',    name: 'Open',        domain: [['state', 'in', ['open', 'in_progress']]] },
      { id: 'blocked', name: 'Blocked',     domain: [['state', '=', 'blocked']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'projectId', 'ownerEmployeeId', 'dueDate', 'estimatedHours'], header: 'name', subtitle: 'projectId' },
  }),
  ...auto('hrtssheet', 'Timesheet', {
    code: { type: 'string', string: 'Code' },
    employeeId: { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
    periodStart: { type: 'date', string: 'From' }, periodEnd: { type: 'date', string: 'To' },
    totalHours: { type: 'decimal', string: 'Total', readonly: true }, billableHours: { type: 'decimal', string: 'Billable', readonly: true },
    utilizationPercent: { type: 'decimal', string: 'Util %', readonly: true }, aiAnomalyFlagsCount: { type: 'integer', string: 'AI flags', readonly: true },
    aiCompletenessPercent: { type: 'decimal', string: 'AI complete %', readonly: true },
    submittedAt: { type: 'datetime', string: 'Submitted', readonly: true }, managerApprovedAt: { type: 'datetime', string: 'Approved', readonly: true },
    state: { type: 'enum', string: 'Status' }, notes: { type: 'text', string: 'Notes' },
  }, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'mine',           name: 'Mine',        domain: [['employeeId', '=', '{me}']] },
      { id: 'to_approve',     name: 'To approve',  domain: [['state', '=', 'submitted']] },
      { id: 'draft',          name: 'Drafts',      domain: [['state', 'in', ['draft', 'in_progress']]] },
      { id: 'flagged',        name: 'AI-flagged',  domain: [['aiAnomalyFlagsCount', '>', 0]] },
    ],
    actions: ['action_submit', 'action_approve'],
    kanban: { groupBy: 'state', cardFields: ['code', 'employeeId', 'periodStart', 'totalHours', 'billableHours', 'aiAnomalyFlagsCount'], header: 'code', subtitle: 'employeeId' },
  }),
  ...auto('hrtsentry', 'TimesheetEntry', {
    employeeId: { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
    projectId: { type: 'many2one', string: 'Project', reference: 'hr_timesheet_projects' },
    taskId: { type: 'many2one', string: 'Task', reference: 'hr_timesheet_tasks' },
    workDate: { type: 'date', string: 'Date' }, hours: { type: 'decimal', string: 'Hours' },
    description: { type: 'text', string: 'Description' }, isBillable: { type: 'boolean', string: 'Billable' },
    billingRate: { type: 'decimal', string: 'Rate' }, billableAmount: { type: 'decimal', string: 'Amount' }, currencyCode: { type: 'string', string: 'Curr' },
    source: { type: 'enum', string: 'Source' }, aiCategorizationConfidence: { type: 'decimal', string: 'AI conf', readonly: true },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-workDate'],
    filters: [
      { id: 'mine',     name: 'Mine',        domain: [['employeeId', '=', '{me}']] },
      { id: 'billable', name: 'Billable',    domain: [['isBillable', '=', true]] },
      { id: 'ai',       name: 'AI-drafted',  domain: [['source', 'in', ['ai_autofill_accepted', 'ai_autofill_pending']]] },
    ],
    kanban: { groupBy: 'projectId', cardFields: ['workDate', 'hours', 'description', 'isBillable', 'source'], header: 'workDate', subtitle: 'projectId' },
  }),
  ...auto('hrtspol', 'TimesheetPolicy', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    branchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' }, isCompanyDefault: { type: 'boolean', string: 'Default' },
    expectedHoursPerWeek: { type: 'decimal', string: 'Expected h/wk' }, maxHoursPerDay: { type: 'decimal', string: 'Max h/day' },
    billableTargetPercent: { type: 'integer', string: 'Billable %' }, utilizationTargetPercent: { type: 'integer', string: 'Util %' },
    completenessThresholdPercent: { type: 'integer', string: 'Complete %' }, autoSubmitOnCompleteness: { type: 'boolean', string: 'Auto-submit' },
    autoApproveConfidenceThreshold: { type: 'decimal', string: 'Auto-appr ≥' },
    reminderDayOfWeek: { type: 'enum', string: 'Reminder day' }, reminderHourLocal: { type: 'integer', string: 'Reminder hour' },
    anomalyEnabled: { type: 'boolean', string: 'Anomaly' }, isActive: { type: 'boolean', string: 'Active' },
  }),
]
export { allHrmsTimesheetsViews as allViews }
