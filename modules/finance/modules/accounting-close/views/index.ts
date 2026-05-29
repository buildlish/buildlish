type FM = Record<string, any>
const MOD = 'accounting-close'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const tmplFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  category: { type: 'enum' }, sequence: { type: 'integer' }, frequency: { type: 'enum' },
  dueOffsetDays: { type: 'integer' },
  defaultAssigneeUserId: { type: 'many2one', reference: 'users' },
  defaultReviewerUserId: { type: 'many2one', reference: 'users' },
  isBlocking: { type: 'boolean' }, requiresEvidence: { type: 'boolean' }, requiresApproval: { type: 'boolean' },
  automationKind: { type: 'enum' }, automationHandler: { type: 'string' }, isActive: { type: 'boolean' },
}
const runFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  fiscalYearId: { type: 'many2one', reference: 'acc_fiscal_years' },
  companyId: { type: 'many2one', reference: 'companies' },
  closeKind: { type: 'enum' }, state: { type: 'enum' }, targetCloseDate: { type: 'date' },
  startedAt: { type: 'datetime' }, softClosedAt: { type: 'datetime' }, hardClosedAt: { type: 'datetime' },
  ownerUserId: { type: 'many2one', reference: 'users' },
  reviewerUserId: { type: 'many2one', reference: 'users' },
  softClosedByUserId: { type: 'many2one', reference: 'users' },
  hardClosedByUserId: { type: 'many2one', reference: 'users' },
  totalTasks: { type: 'integer', readonly: true }, tasksCompleted: { type: 'integer', readonly: true },
  tasksBlocking: { type: 'integer', readonly: true }, tasksOverdue: { type: 'integer', readonly: true },
  exceptionsOpen: { type: 'integer', readonly: true }, progressPct: { type: 'decimal', readonly: true },
  notes: { type: 'text' },
}
const taskFields: FM = {
  runId: { type: 'many2one', reference: 'acc_close_runs' },
  templateId: { type: 'many2one', reference: 'acc_close_task_templates' },
  sequence: { type: 'integer' }, code: { type: 'string' }, name: { type: 'string' },
  description: { type: 'text' }, category: { type: 'enum' },
  assigneeUserId: { type: 'many2one', reference: 'users' },
  reviewerUserId: { type: 'many2one', reference: 'users' },
  dueAt: { type: 'datetime' }, state: { type: 'enum' },
  startedAt: { type: 'datetime' }, completedAt: { type: 'datetime' },
  completedByUserId: { type: 'many2one', reference: 'users' },
  isBlocking: { type: 'boolean' }, requiresEvidence: { type: 'boolean' }, requiresApproval: { type: 'boolean' },
  automationKind: { type: 'enum' }, automationHandler: { type: 'string' },
  notes: { type: 'text' },
}
const excpFields: FM = {
  runId: { type: 'many2one', reference: 'acc_close_runs' },
  taskId: { type: 'many2one', reference: 'acc_close_tasks' },
  exceptionKind: { type: 'enum' }, severity: { type: 'enum' }, isBlocking: { type: 'boolean' },
  summary: { type: 'string' }, detail: { type: 'text' },
  amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  state: { type: 'enum' }, resolutionKind: { type: 'enum' }, resolutionNote: { type: 'text' },
  resolutionJournalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  assignedToUserId: { type: 'many2one', reference: 'users' },
  resolvedByUserId: { type: 'many2one', reference: 'users' },
  resolvedAt: { type: 'datetime', readonly: true },
}

export const allCloseViews = [
  ...auto('closetasktemplate', 'CloseTaskTemplate', tmplFields, 'category'),
  ...auto('closerun', 'CloseRun', runFields, 'state'),
  ...auto('closetask', 'CloseTask', taskFields, 'state'),
  ...auto('closeexception', 'CloseException', excpFields, 'state'),
]
export { allCloseViews as allViews }
