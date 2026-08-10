/**
 * hrms.benefits views — carriers, plans, enrollment windows, enrollments, claims.
 */
type FieldMap = Record<string, any>
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const auto = (id: string, model: string, cols: FieldMap, opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts }) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.benefits', is_default: true, definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']), fields: cols, filters: opts?.filters, ...(opts?.listActions ? { actions: opts.listActions } : {}) } },
    { id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.benefits', is_default: true, definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, ...(opts?.smartButtons || opts?.actions ? { header: { ...(opts.smartButtons ? { smartButtons: opts.smartButtons } : {}), ...(opts.actions ? { actions: opts.actions } : {}) } } : {}), fields: cols, layout: opts?.formLayout || { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] } } },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({ id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.benefits', is_default: false, definition: { id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model, groupBy: k.groupBy, limit: 30, fields: kanbanCols, card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) } } })
  }
  return out
}

export const allHrmsBenefitsViews = [
  ...auto('hrbencar', 'BenefitCarrier', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' }, localName: { type: 'string', string: 'Local name' },
    kind: { type: 'enum', string: 'Kind' }, countryCode: { type: 'string', string: 'Country' },
    website: { type: 'string', string: 'Website' }, supportPhone: { type: 'string', string: 'Support' },
    claimsPortalUrl: { type: 'string', string: 'Claims portal' }, accountManagerName: { type: 'string', string: 'AM' },
    contractStartDate: { type: 'date', string: 'Contract start' }, contractEndDate: { type: 'date', string: 'Contract end' },
    isActive: { type: 'boolean', string: 'Active' },
  }, {
    orderBy: ['kind', 'name'],
    filters: [{ id: 'active', name: 'Active', domain: [['isActive', '=', true]] }],
    kanban: { groupBy: 'kind', cardFields: ['name', 'countryCode', 'accountManagerName', 'isActive'], header: 'name', subtitle: 'kind' },
  }),
  ...auto('hrbenplan', 'BenefitPlan', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    carrierId: { type: 'many2one', string: 'Carrier', reference: 'hr_benefit_carriers' },
    branchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' },
    planKind: { type: 'enum', string: 'Kind' }, coverageTier: { type: 'enum', string: 'Tier' }, networkKind: { type: 'enum', string: 'Network' },
    planYear: { type: 'integer', string: 'Year' }, effectiveFrom: { type: 'date', string: 'From' }, effectiveTo: { type: 'date', string: 'To' },
    employerContributionPercent: { type: 'decimal', string: 'Employer %' }, employeeMonthlyCost: { type: 'decimal', string: 'EE monthly' },
    employeeMonthlyCostFamily: { type: 'decimal', string: 'EE family monthly' },
    deductibleIndividual: { type: 'decimal', string: 'Deductible (ind)' }, deductibleFamily: { type: 'decimal', string: 'Deductible (fam)' },
    outOfPocketMaxIndividual: { type: 'decimal', string: 'OOP max' }, coinsurancePercent: { type: 'decimal', string: 'Coinsurance %' },
    coversMaternity: { type: 'boolean', string: 'Maternity' }, coversMentalHealth: { type: 'boolean', string: 'Mental health' }, coversDentalIncluded: { type: 'boolean', string: 'Dental' },
    isRecommendedForFamilies: { type: 'boolean', string: 'Family rec' }, isBudgetFriendly: { type: 'boolean', string: 'Budget' }, isPremium: { type: 'boolean', string: 'Premium' },
    isActive: { type: 'boolean', string: 'Active' },
  }, {
    orderBy: ['planKind', 'coverageTier'],
    filters: [
      { id: 'medical', name: 'Medical', domain: [['planKind', '=', 'medical']] },
      { id: 'dental',  name: 'Dental',  domain: [['planKind', '=', 'dental']] },
      { id: 'vision',  name: 'Vision',  domain: [['planKind', '=', 'vision']] },
      { id: 'active',  name: 'Active',  domain: [['isActive', '=', true]] },
    ],
    kanban: { groupBy: 'planKind', cardFields: ['name', 'coverageTier', 'employeeMonthlyCost', 'planYear'], header: 'name', subtitle: 'coverageTier' },
  }),
  ...auto('hrbenwin', 'BenefitEnrollmentWindow', {
    code: { type: 'string', string: 'Code' }, name: { type: 'string', string: 'Name' },
    kind: { type: 'enum', string: 'Kind' }, planYear: { type: 'integer', string: 'Year' },
    branchId: { type: 'many2one', string: 'Branch', reference: 'hr_branches' },
    openFrom: { type: 'datetime', string: 'Opens' }, openUntil: { type: 'datetime', string: 'Closes' },
    coverageStartsOn: { type: 'date', string: 'Coverage from' }, coverageEndsOn: { type: 'date', string: 'Coverage to' },
    qualifyingEventKind: { type: 'enum', string: 'QLE' }, qualifyingEventDate: { type: 'date', string: 'QLE date' },
    autoDefaultOnClose: { type: 'boolean', string: 'Auto-default' }, autoDefaultPlanId: { type: 'many2one', string: 'Default plan', reference: 'hr_benefit_plans' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-openFrom'],
    filters: [
      { id: 'open',    name: 'Open',    domain: [['state', '=', 'open']] },
      { id: 'closing', name: 'Closing', domain: [['state', '=', 'closing_soon']] },
      { id: 'qle',     name: 'QLE',     domain: [['kind', '=', 'qualifying_life_event']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'kind', 'openFrom', 'openUntil', 'planYear'], header: 'name', subtitle: 'kind' },
  }),
  ...auto('hrbenenrol', 'BenefitEnrollment', {
    code: { type: 'string', string: 'Code' },
    employeeId: { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
    planId: { type: 'many2one', string: 'Plan', reference: 'hr_benefit_plans' },
    windowId: { type: 'many2one', string: 'Window', reference: 'hr_benefit_enrollment_windows' },
    coverageTier: { type: 'enum', string: 'Tier' }, coveredDependentCount: { type: 'integer', string: '# deps', readonly: true },
    employeeMonthlyCostSnapshot: { type: 'decimal', string: 'EE cost/mo' }, employerMonthlyContributionSnapshot: { type: 'decimal', string: 'ER cost/mo' },
    effectiveFrom: { type: 'date', string: 'From' }, effectiveTo: { type: 'date', string: 'To' },
    carrierMemberNumber: { type: 'string', string: 'Member #' }, idCardUrl: { type: 'string', string: 'ID card' },
    aiRecommendedPlanId: { type: 'many2one', string: 'AI recommended', reference: 'hr_benefit_plans', readonly: true },
    aiRecommendedConfidence: { type: 'decimal', string: 'AI conf', readonly: true },
    employeeAcceptedAiRecommendation: { type: 'boolean', string: 'Followed AI?' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-effectiveFrom'],
    filters: [
      { id: 'mine',   name: 'Mine',   domain: [['employeeId', '=', '{me}']] },
      { id: 'active', name: 'Active', domain: [['state', '=', 'active']] },
      { id: 'draft',  name: 'Draft',  domain: [['state', '=', 'draft']] },
    ],
    actions: ['action_activate', 'action_waive'],
    kanban: { groupBy: 'state', cardFields: ['code', 'employeeId', 'planId', 'coverageTier', 'employeeMonthlyCostSnapshot'], header: 'code', subtitle: 'employeeId' },
  }),
  ...auto('hrbenclaim', 'BenefitClaim', {
    code: { type: 'string', string: 'Code' },
    employeeId: { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
    enrollmentId: { type: 'many2one', string: 'Enrollment', reference: 'hr_benefit_enrollments' },
    dependentId: { type: 'many2one', string: 'Dependent', reference: 'hr_employee_dependents' },
    claimKind: { type: 'enum', string: 'Kind' }, incidentDate: { type: 'date', string: 'Incident' },
    providerName: { type: 'string', string: 'Provider' }, providerInvoiceNumber: { type: 'string', string: 'Invoice' },
    claimAmount: { type: 'decimal', string: 'Amount' }, approvedAmount: { type: 'decimal', string: 'Approved' }, reimbursedAmount: { type: 'decimal', string: 'Reimbursed' },
    outOfPocketAmount: { type: 'decimal', string: 'OOP' }, currencyCode: { type: 'string', string: 'Curr' },
    carrierClaimNumber: { type: 'string', string: 'Carrier #' },
    aiAnomalyFlag: { type: 'boolean', string: 'AI flagged', readonly: true }, aiAnomalyReason: { type: 'text', string: 'AI reason', readonly: true },
    reimbursedThroughPayroll: { type: 'boolean', string: 'Via payroll' },
    state: { type: 'enum', string: 'Status' },
  }, {
    orderBy: ['-submittedAt'],
    filters: [
      { id: 'mine',    name: 'Mine',    domain: [['employeeId', '=', '{me}']] },
      { id: 'pending', name: 'Pending', domain: [['state', 'in', ['submitted', 'under_review']]] },
      { id: 'ai_flag', name: 'AI flagged', domain: [['aiAnomalyFlag', '=', true]] },
      { id: 'paid',    name: 'Paid',    domain: [['state', '=', 'paid']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'employeeId', 'claimKind', 'claimAmount', 'aiAnomalyFlag'], header: 'code', subtitle: 'employeeId' },
  }),
]

export { allHrmsBenefitsViews as allViews }
