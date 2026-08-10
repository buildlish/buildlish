type FieldMap = Record<string, any>
type KanbanOpts = { groupBy: string; cardFields?: string[]; header?: string; subtitle?: string }
const auto = (id: string, model: string, cols: FieldMap, opts?: { orderBy?: string[]; filters?: any[]; actions?: string[]; kanban?: KanbanOpts }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.contractors', is_default: true, definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, orderBy: opts?.orderBy ?? (cols.code ? ['code'] : ['-createdAt']), fields: cols, filters: opts?.filters } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.contractors', is_default: true, definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, ...(opts?.actions ? { header: { actions: opts.actions } } : {}), fields: cols, layout: { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] } } },
  ]
  if (opts?.kanban) {
    const k = opts.kanban; const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5); const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({ id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.contractors', is_default: false, definition: { id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model, groupBy: k.groupBy, limit: 30, fields: kanbanCols, card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) } } })
  }
  return out
}

export const allHrmsContractorsViews = [
  ...auto('hragy', 'ContractorAgency', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' }, agencyKind: { type: 'enum', string: 'Kind' },
    countryCode: { type: 'string', string: 'Country' }, accountManagerName: { type: 'string', string: 'AM' },
    invoicingCycleDays: { type: 'integer', string: 'Cycle (d)' }, paymentTermsDays: { type: 'integer', string: 'NET' }, marginPercent: { type: 'decimal', string: 'Margin %' },
    contractStartDate: { type: 'date', string: 'Contract start' }, contractEndDate: { type: 'date', string: 'Contract end' },
    isActive: { type: 'boolean', string: 'Active' },
  }, { orderBy: ['name'] }),
  ...auto('hrcontr', 'Contractor', {
    code: { type: 'string', string: 'Code' }, fullName: { type: 'string', string: 'Name' }, email: { type: 'string', string: 'Email' },
    engagementKind: { type: 'enum', string: 'Engagement' }, agencyId: { type: 'many2one', string: 'Agency', reference: 'hr_contractor_agencies' },
    countryCode: { type: 'string', string: 'Country' }, businessName: { type: 'string', string: 'Business' },
    hasSignedNda: { type: 'boolean', string: 'NDA' }, hasSignedContract: { type: 'boolean', string: 'Contract' },
    defaultBillingRate: { type: 'decimal', string: 'Rate' }, rateUnit: { type: 'enum', string: 'Unit' }, rateCurrency: { type: 'string', string: 'Curr' },
    misclassificationRiskScore: { type: 'decimal', string: 'Risk', readonly: true }, aiRecommendation: { type: 'enum', string: 'AI reco', readonly: true },
    firstEngagedAt: { type: 'date', string: 'First engaged' }, lastEngagedAt: { type: 'date', string: 'Last engaged' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-lastEngagedAt'],
    filters: [
      { id: 'active',        name: 'Active',       domain: [['state', '=', 'active']] },
      { id: 'high_risk',     name: 'High risk',    domain: [['misclassificationRiskScore', '>=', 0.5]] },
      { id: 'convert_reco',  name: 'AI: convert',  domain: [['aiRecommendation', '=', 'convert_to_employee']] },
      { id: 'onboarding',    name: 'Onboarding',   domain: [['state', '=', 'onboarding']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['fullName', 'engagementKind', 'agencyId', 'misclassificationRiskScore'], header: 'fullName', subtitle: 'engagementKind' },
  }),
  ...auto('hrcasgn', 'ContractorAssignment', {
    code: { type: 'string', string: 'Code' },
    contractorId: { type: 'many2one', string: 'Contractor', reference: 'hr_contractors' },
    projectName: { type: 'string', string: 'Project' },
    hiringManagerEmployeeId: { type: 'many2one', string: 'Hiring mgr', reference: 'hr_employees' },
    departmentId: { type: 'many2one', string: 'Dept', reference: 'hr_departments' },
    startDate: { type: 'date', string: 'Start' }, endDate: { type: 'date', string: 'End' }, isOpenEnded: { type: 'boolean', string: 'Open-ended' },
    budgetAmount: { type: 'decimal', string: 'Budget' }, budgetCurrency: { type: 'string', string: 'Curr' },
    invoicedAmount: { type: 'decimal', string: 'Invoiced', readonly: true }, paidAmount: { type: 'decimal', string: 'Paid', readonly: true },
    burnPercent: { type: 'decimal', string: 'Burn %', readonly: true },
    aiForecastFinalCost: { type: 'decimal', string: 'AI forecast', readonly: true }, aiOverrunRisk: { type: 'decimal', string: 'Overrun risk', readonly: true },
    billingRate: { type: 'decimal', string: 'Rate' }, rateUnit: { type: 'string', string: 'Unit' },
    subjectToIr35: { type: 'boolean', string: 'IR35?' }, ir35Determination: { type: 'enum', string: 'IR35' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-startDate'],
    filters: [
      { id: 'active',   name: 'Active',        domain: [['state', '=', 'active']] },
      { id: 'overrun',  name: 'Overrun risk',  domain: [['aiOverrunRisk', '>=', 0.3]] },
      { id: 'ir35',     name: 'IR35 in scope', domain: [['subjectToIr35', '=', true]] },
      { id: 'mine',     name: 'My hires',      domain: [['hiringManagerEmployeeId', '=', '{me}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'contractorId', 'projectName', 'burnPercent', 'aiOverrunRisk'], header: 'code', subtitle: 'projectName' },
  }),
  ...auto('hrcts', 'ContractorTimesheet', {
    code: { type: 'string', string: 'Code' },
    contractorId: { type: 'many2one', string: 'Contractor', reference: 'hr_contractors' },
    assignmentId: { type: 'many2one', string: 'Assignment', reference: 'hr_contractor_assignments' },
    periodStart: { type: 'date', string: 'From' }, periodEnd: { type: 'date', string: 'To' },
    totalHours: { type: 'decimal', string: 'Total h' }, billableHours: { type: 'decimal', string: 'Billable h' },
    billingRate: { type: 'decimal', string: 'Rate' }, billableAmount: { type: 'decimal', string: 'Amount' }, currencyCode: { type: 'string', string: 'Curr' },
    submittedAt: { type: 'datetime', string: 'Submitted', readonly: true }, approvedAt: { type: 'datetime', string: 'Approved', readonly: true },
    aiAnomalyFlags: { type: 'jsonb', string: 'AI flags', readonly: true },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'to_approve', name: 'To approve', domain: [['state', '=', 'submitted']] },
      { id: 'approved',   name: 'Approved',   domain: [['state', '=', 'approved']] },
      { id: 'flagged',    name: 'AI-flagged', domain: [['aiAnomalyFlags', '!=', null]] },
    ],
  }),
  ...auto('hrcinv', 'ContractorInvoice', {
    code: { type: 'string', string: 'Code' }, externalInvoiceNumber: { type: 'string', string: 'Vendor #' },
    contractorId: { type: 'many2one', string: 'Contractor', reference: 'hr_contractors' },
    assignmentId: { type: 'many2one', string: 'Assignment', reference: 'hr_contractor_assignments' },
    invoiceDate: { type: 'date', string: 'Date' }, dueDate: { type: 'date', string: 'Due' },
    amountNet: { type: 'decimal', string: 'Net' }, taxAmount: { type: 'decimal', string: 'Tax' }, amountGross: { type: 'decimal', string: 'Gross' },
    currencyCode: { type: 'string', string: 'Curr' },
    paidAt: { type: 'datetime', string: 'Paid at', readonly: true }, paymentReference: { type: 'string', string: 'Payment ref' },
    aiAnomalyFlags: { type: 'jsonb', string: 'AI flags', readonly: true },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-invoiceDate'],
    filters: [
      { id: 'awaiting_mgr',     name: 'Awaiting mgr',     domain: [['state', '=', 'awaiting_manager']] },
      { id: 'awaiting_fin',     name: 'Awaiting finance', domain: [['state', '=', 'awaiting_finance']] },
      { id: 'unpaid',           name: 'Unpaid',           domain: [['state', 'in', ['approved']]] },
      { id: 'flagged',          name: 'AI-flagged',       domain: [['aiAnomalyFlags', '!=', null]] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'contractorId', 'invoiceDate', 'amountGross', 'aiAnomalyFlags'], header: 'code', subtitle: 'contractorId' },
  }),
]
export { allHrmsContractorsViews as allViews }
