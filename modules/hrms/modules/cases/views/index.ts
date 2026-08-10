type FieldMap = Record<string, any>
type KanbanOpts = { groupBy: string; cardFields?: string[]; header?: string; subtitle?: string }
const auto = (id: string, model: string, cols: FieldMap, opts?: { orderBy?: string[]; filters?: any[]; actions?: string[]; kanban?: KanbanOpts }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.cases', is_default: true, definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, orderBy: opts?.orderBy ?? (cols.code ? ['code'] : ['-createdAt']), fields: cols, filters: opts?.filters } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.cases', is_default: true, definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, ...(opts?.actions ? { header: { actions: opts.actions } } : {}), fields: cols, layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] } } },
  ]
  if (opts?.kanban) {
    const k = opts.kanban; const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5); const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({ id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.cases', is_default: false, definition: { id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model, groupBy: k.groupBy, limit: 30, fields: kanbanCols, card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) } } })
  }
  return out
}

export const allHrmsCasesViews = [
  ...auto('hrctype', 'HrCaseType', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' }, category: { type: 'enum', string: 'Category' },
    defaultSeverity: { type: 'enum', string: 'Default sev' }, isConfidential: { type: 'boolean', string: 'Confidential' },
    isAnonymousAllowed: { type: 'boolean', string: 'Anonymous' }, defaultAssigneeRole: { type: 'enum', string: 'Owner role' },
    slaFirstResponseMinutes: { type: 'integer', string: 'FR SLA (min)' }, slaResolutionHours: { type: 'integer', string: 'Res SLA (hr)' },
    isSelfService: { type: 'boolean', string: 'Self-service' }, isActive: { type: 'boolean', string: 'Active' },
  }, { orderBy: ['category', 'sequence'] }),
  ...auto('hrcase', 'HrCase', {
    code: { type: 'string', string: 'Code' }, subject: { type: 'string', string: 'Subject' },
    caseTypeId: { type: 'many2one', string: 'Type', reference: 'hr_case_types' }, severity: { type: 'enum', string: 'Severity' }, urgency: { type: 'enum', string: 'Urgency' },
    reporterEmployeeId: { type: 'many2one', string: 'Reporter', reference: 'hr_employees' },
    subjectEmployeeId: { type: 'many2one', string: 'Subject', reference: 'hr_employees' },
    isAnonymous: { type: 'boolean', string: 'Anonymous' }, isConfidential: { type: 'boolean', string: 'Confidential' },
    assignedToEmployeeId: { type: 'many2one', string: 'Assignee', reference: 'hr_employees' },
    slaFirstResponseDueAt: { type: 'datetime', string: 'FR due' }, slaResolutionDueAt: { type: 'datetime', string: 'Res due' },
    firstResponseAt: { type: 'datetime', string: 'FR at', readonly: true }, resolvedAt: { type: 'datetime', string: 'Resolved', readonly: true },
    isSlaBreached: { type: 'boolean', string: 'SLA breached', readonly: true }, riskOfSlaBreach: { type: 'boolean', string: 'SLA risk', readonly: true },
    aiSuggestedTypeId: { type: 'many2one', string: 'AI type', reference: 'hr_case_types', readonly: true },
    aiSuggestedAssigneeId: { type: 'many2one', string: 'AI assignee', reference: 'hr_employees', readonly: true },
    aiTriageConfidence: { type: 'decimal', string: 'AI conf', readonly: true },
    aiSentiment: { type: 'enum', string: 'Sentiment', readonly: true },
    resolutionKind: { type: 'enum', string: 'Resolution' }, resolutionSummary: { type: 'text', string: 'Resolution note' },
    satisfactionScore: { type: 'integer', string: 'CSAT' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine_open',       name: 'My open',       domain: [['assignedToEmployeeId', '=', '{me}'], ['state', 'in', ['open', 'assigned', 'in_triage', 'awaiting_reporter']]] },
      { id: 'reported_by_me',  name: 'Reported by me',domain: [['reporterEmployeeId', '=', '{me}']] },
      { id: 'critical',        name: 'Critical',      domain: [['severity', '=', 'critical']] },
      { id: 'sla_risk',        name: 'SLA risk',      domain: [['riskOfSlaBreach', '=', true]] },
      { id: 'sla_breached',    name: 'SLA breached',  domain: [['isSlaBreached', '=', true]] },
      { id: 'confidential',    name: 'Confidential',  domain: [['isConfidential', '=', true]] },
    ],
    actions: ['action_resolve', 'action_escalate'],
    kanban: { groupBy: 'state', cardFields: ['code', 'subject', 'reporterEmployeeId', 'severity', 'slaResolutionDueAt'], header: 'code', subtitle: 'subject' },
  }),
  ...auto('hrcmsg', 'HrCaseMessage', {
    caseId: { type: 'many2one', string: 'Case', reference: 'hr_cases' },
    authorEmployeeId: { type: 'many2one', string: 'Author', reference: 'hr_employees' },
    authorKind: { type: 'enum', string: 'Kind' }, audience: { type: 'enum', string: 'Audience' }, kind: { type: 'enum', string: 'Message' },
    body: { type: 'text', string: 'Body' }, sentAt: { type: 'datetime', string: 'Sent' },
    aiConfidence: { type: 'decimal', string: 'AI conf', readonly: true }, editedFromAiDraft: { type: 'boolean', string: 'From AI draft?' },
  }, { orderBy: ['-sentAt'] }),
  ...auto('hrkb', 'HrKnowledgeArticle', {
    code: { type: 'string', string: 'Code' }, title: { type: 'string', string: 'Title' }, slug: { type: 'string', string: 'Slug' },
    category: { type: 'enum', string: 'Category' }, languageCode: { type: 'string', string: 'Lang' },
    summary: { type: 'text', string: 'Summary' }, bodyMarkdown: { type: 'text', string: 'Body' },
    ownerEmployeeId: { type: 'many2one', string: 'Owner', reference: 'hr_employees' },
    isPublished: { type: 'boolean', string: 'Published' }, version: { type: 'integer', string: 'Version' },
    aiCitationCount: { type: 'integer', string: 'AI citations', readonly: true },
    helpfulCount: { type: 'integer', string: 'Helpful', readonly: true }, unhelpfulCount: { type: 'integer', string: 'Unhelpful', readonly: true },
    lastReviewedAt: { type: 'datetime', string: 'Reviewed' }, nextReviewDueAt: { type: 'datetime', string: 'Next review' },
  }, {
    orderBy: ['category', 'title'],
    filters: [
      { id: 'published', name: 'Published', domain: [['isPublished', '=', true]] },
      { id: 'draft',     name: 'Draft',     domain: [['isPublished', '=', false]] },
      { id: 'stale',     name: 'Stale',     domain: [['nextReviewDueAt', '<=', '{today}']] },
    ],
    kanban: { groupBy: 'category', cardFields: ['title', 'languageCode', 'version', 'aiCitationCount'], header: 'title', subtitle: 'category' },
  }),
  ...auto('hrcpol', 'HrCasePolicy', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    branchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' }, isCompanyDefault: { type: 'boolean', string: 'Default' },
    autoAssignEnabled: { type: 'boolean', string: 'Auto-assign' }, autoReplyEnabled: { type: 'boolean', string: 'Auto-reply' },
    autoReplyThreshold: { type: 'decimal', string: 'Auto-reply ≥' }, autoCloseAfterResolvedDays: { type: 'integer', string: 'Auto-close (d)' },
    escalateOnSlaBreachHoursBefore: { type: 'integer', string: 'Escalate (h before SLA)' },
    hideAnonymousReporterName: { type: 'boolean', string: 'Hide anonymous' },
    routeDistressedToHumanImmediately: { type: 'boolean', string: 'Distressed → human' },
    isActive: { type: 'boolean', string: 'Active' },
  }),
]
export { allHrmsCasesViews as allViews }
