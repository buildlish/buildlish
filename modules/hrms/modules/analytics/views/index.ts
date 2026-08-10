type FieldMap = Record<string, any>
type KanbanOpts = { groupBy: string; cardFields?: string[]; header?: string; subtitle?: string }
const auto = (id: string, model: string, cols: FieldMap, opts?: { orderBy?: string[]; filters?: any[]; actions?: string[]; kanban?: KanbanOpts }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.analytics', is_default: true, definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, orderBy: opts?.orderBy ?? (cols.code ? ['code'] : ['-createdAt']), fields: cols, filters: opts?.filters } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.analytics', is_default: true, definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: cols, layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] } } },
  ]
  if (opts?.kanban) {
    const k = opts.kanban; const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5); const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({ id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.analytics', is_default: false, definition: { id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model, groupBy: k.groupBy, limit: 30, fields: kanbanCols, card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) } } })
  }
  return out
}

export const allHrmsAnalyticsViews = [
  ...auto('hrhcplan', 'HeadcountPlan', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    branchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' },
    departmentId: { type: 'many2one', string: 'Dept', reference: 'hr_departments' },
    ownerEmployeeId: { type: 'many2one', string: 'Owner', reference: 'hr_employees' },
    periodStart: { type: 'date', string: 'From' }, periodEnd: { type: 'date', string: 'To' },
    fiscalYear: { type: 'integer', string: 'FY' }, fiscalQuarter: { type: 'integer', string: 'Q' },
    openingHeadcount: { type: 'integer', string: 'Opening' }, targetClosingHeadcount: { type: 'integer', string: 'Target closing' },
    plannedHires: { type: 'integer', string: 'Hires' }, plannedExits: { type: 'integer', string: 'Exits' },
    actualHires: { type: 'integer', string: 'Actual hires', readonly: true }, actualExits: { type: 'integer', string: 'Actual exits', readonly: true },
    actualClosingHeadcount: { type: 'integer', string: 'Actual closing', readonly: true },
    varianceHeadcount: { type: 'integer', string: 'Variance', readonly: true }, variancePercent: { type: 'decimal', string: 'Var %', readonly: true },
    aiAttritionForecast: { type: 'integer', string: 'AI attrition forecast', readonly: true },
    aiClosingHeadcountForecast: { type: 'integer', string: 'AI closing forecast', readonly: true },
    budgetSalaryTotal: { type: 'decimal', string: 'Budget' }, budgetCurrency: { type: 'string', string: 'Curr' },
    lockedForHiring: { type: 'boolean', string: 'Locked' }, state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'active',   name: 'Active',    domain: [['state', '=', 'active']] },
      { id: 'over',     name: 'Over plan', domain: [['varianceHeadcount', '>', 0]] },
      { id: 'under',    name: 'Under plan',domain: [['varianceHeadcount', '<', 0]] },
      { id: 'locked',   name: 'Locked',    domain: [['lockedForHiring', '=', true]] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'departmentId', 'periodStart', 'targetClosingHeadcount', 'variancePercent'], header: 'name', subtitle: 'departmentId' },
  }),
  ...auto('hrkpi', 'HrKpiSnapshot', {
    kpiCode: { type: 'enum', string: 'KPI' }, scopeKind: { type: 'enum', string: 'Scope' },
    scopeLabel: { type: 'string', string: 'Scope label' }, snapshotDate: { type: 'date', string: 'Date' },
    granularity: { type: 'enum', string: 'Granularity' }, value: { type: 'decimal', string: 'Value' }, unit: { type: 'string', string: 'Unit' },
    priorPeriodValue: { type: 'decimal', string: 'Prior' }, changePercent: { type: 'decimal', string: 'Δ %' },
    targetValue: { type: 'decimal', string: 'Target' }, varianceToTarget: { type: 'decimal', string: 'Var to target' },
    aiAnomalyFlag: { type: 'boolean', string: 'AI anomaly', readonly: true },
    aiAnomalyZScore: { type: 'decimal', string: 'z', readonly: true },
    aiNarrative: { type: 'text', string: 'AI narrative', readonly: true },
  }, {
    orderBy: ['-snapshotDate'],
    filters: [
      { id: 'anomalies', name: 'Anomalies',  domain: [['aiAnomalyFlag', '=', true]] },
      { id: 'company',   name: 'Company',    domain: [['scopeKind', '=', 'company']] },
      { id: 'department',name: 'Department', domain: [['scopeKind', '=', 'department']] },
    ],
  }),
  ...auto('hrdash', 'HrDashboard', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    ownerEmployeeId: { type: 'many2one', string: 'Owner', reference: 'hr_employees' },
    audienceKind: { type: 'enum', string: 'Audience' },
    branchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' },
    departmentId: { type: 'many2one', string: 'Dept', reference: 'hr_departments' },
    isDefault: { type: 'boolean', string: 'Default' }, isFavorite: { type: 'boolean', string: 'Favorite' },
    lastViewedAt: { type: 'datetime', string: 'Last viewed', readonly: true },
    viewCount: { type: 'integer', string: 'Views', readonly: true },
    aiInsightsEnabled: { type: 'boolean', string: 'AI insights' },
  }, {
    orderBy: ['-lastViewedAt'],
    filters: [
      { id: 'mine',       name: 'Mine',       domain: [['ownerEmployeeId', '=', '{me}']] },
      { id: 'favorite',   name: 'Favorites',  domain: [['isFavorite', '=', true]] },
      { id: 'company',    name: 'Company',    domain: [['audienceKind', 'in', ['company_hr', 'company_all', 'exec', 'board']]] },
    ],
    kanban: { groupBy: 'audienceKind', cardFields: ['name', 'ownerEmployeeId', 'viewCount', 'lastViewedAt'], header: 'name', subtitle: 'audienceKind' },
  }),
  ...auto('hrwidget', 'HrDashboardWidget', {
    dashboardId: { type: 'many2one', string: 'Dashboard', reference: 'hr_dashboards' },
    title: { type: 'string', string: 'Title' }, widgetKind: { type: 'enum', string: 'Kind' },
    kpiCode: { type: 'enum', string: 'KPI' }, savedReportId: { type: 'many2one', string: 'Report', reference: 'hr_saved_reports' },
    period: { type: 'enum', string: 'Period' }, unit: { type: 'string', string: 'Unit' },
    aiNarrateEnabled: { type: 'boolean', string: 'AI narrate' },
    aiLatestNarrative: { type: 'text', string: 'AI narrative', readonly: true },
    aiLatestNarrativeAt: { type: 'datetime', string: 'AI at', readonly: true },
  }, { orderBy: ['dashboardId', 'positionY', 'positionX'] }),
  ...auto('hrreport', 'HrSavedReport', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    ownerEmployeeId: { type: 'many2one', string: 'Owner', reference: 'hr_employees' },
    sourceModel: { type: 'string', string: 'Source' },
    displayKind: { type: 'enum', string: 'Display' },
    deliveryCadence: { type: 'enum', string: 'Cadence' }, deliveryDayOfWeek: { type: 'enum', string: 'Day' }, deliveryHourLocal: { type: 'integer', string: 'Hour' },
    deliveryFormat: { type: 'enum', string: 'Format' },
    lastRunAt: { type: 'datetime', string: 'Last run', readonly: true }, nextRunAt: { type: 'datetime', string: 'Next run' },
    aiInsightsEnabled: { type: 'boolean', string: 'AI insights' }, isPublic: { type: 'boolean', string: 'Public' },
  }),
]
export { allHrmsAnalyticsViews as allViews }
