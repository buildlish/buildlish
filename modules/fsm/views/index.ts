type FM = Record<string, any>
const MOD = 'fsm'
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
      card: { header: f.code ? 'code' : 'id', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const woFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  workKind: { type: 'enum' }, priority: { type: 'enum' },
  customerContactId: { type: 'many2one', reference: 'contacts' },
  siteName: { type: 'string' }, siteCity: { type: 'string' }, siteCountryCode: { type: 'string' },
  siteAccessNotes: { type: 'text' },
  assetId: { type: 'many2one', reference: 'acc_capital_assets' },
  serialNumber: { type: 'string' },
  requestedDate: { type: 'date' }, scheduledStart: { type: 'datetime' }, scheduledEnd: { type: 'datetime' },
  estimatedDurationMinutes: { type: 'integer' },
  primaryTechnicianId: { type: 'many2one', reference: 'fsm_technicians' },
  crewSize: { type: 'integer' },
  state: { type: 'enum' },
  actualStart: { type: 'datetime', readonly: true }, actualEnd: { type: 'datetime', readonly: true },
  rescheduleCount: { type: 'integer', readonly: true },
  workCompletedDescription: { type: 'text' }, technicianNotes: { type: 'text' },
  customerSignedAt: { type: 'datetime' }, customerSignedByName: { type: 'string' },
  isBillable: { type: 'boolean' }, currencyCode: { type: 'string' },
  laborAmount: { type: 'decimal' }, partsAmount: { type: 'decimal' }, travelAmount: { type: 'decimal' },
  totalAmount: { type: 'decimal' }, invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  helpdeskTicketId: { type: 'many2one', reference: 'helpdesk_tickets' },
}
const wolFields: FM = {
  workOrderId: { type: 'many2one', reference: 'fsm_work_orders' }, sequence: { type: 'integer' },
  lineKind: { type: 'enum' }, description: { type: 'string' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  quantity: { type: 'decimal' }, unitPrice: { type: 'decimal' },
  discountPct: { type: 'decimal' }, lineTotal: { type: 'decimal' },
  technicianId: { type: 'many2one', reference: 'fsm_technicians' },
  laborStartedAt: { type: 'datetime' }, laborEndedAt: { type: 'datetime' },
  state: { type: 'enum' },
}
const techFields: FM = {
  code: { type: 'string' }, displayName: { type: 'string' },
  employeeId: { type: 'many2one', reference: 'hr_employees' },
  userId: { type: 'many2one', reference: 'users' },
  email: { type: 'string' }, phone: { type: 'string' },
  skillTags: { type: 'tags' }, certifications: { type: 'json' },
  homeBaseCity: { type: 'string' }, serviceRadiusKm: { type: 'integer' },
  workShiftKind: { type: 'enum' }, laborRate: { type: 'decimal' },
  vehicleId: { type: 'many2one', reference: 'fleet_vehicles' },
  currentStatus: { type: 'enum' },
  currentWorkOrderId: { type: 'many2one', reference: 'fsm_work_orders' },
  jobsCompletedThisMonth: { type: 'integer', readonly: true },
  customerSatisfactionPct: { type: 'decimal', readonly: true },
  isActive: { type: 'boolean' },
}
const visitFields: FM = {
  code: { type: 'string' }, workOrderId: { type: 'many2one', reference: 'fsm_work_orders' },
  sequence: { type: 'integer' }, visitKind: { type: 'enum' },
  technicianId: { type: 'many2one', reference: 'fsm_technicians' },
  scheduledStart: { type: 'datetime' }, scheduledEnd: { type: 'datetime' },
  enRouteAt: { type: 'datetime' }, arrivedAt: { type: 'datetime' },
  completedAt: { type: 'datetime' }, departedAt: { type: 'datetime' },
  state: { type: 'enum' }, customerSignedByName: { type: 'string' },
  customerSatisfactionRating: { type: 'integer' }, technicianNotes: { type: 'text' },
  travelDistanceKm: { type: 'decimal' }, travelDurationMinutes: { type: 'integer' },
}
const dispatchFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  dispatchDate: { type: 'date' }, shiftKind: { type: 'enum' }, state: { type: 'enum' },
  algorithm: { type: 'enum' }, branchId: { type: 'many2one', reference: 'branches' },
  totalDriveDistanceKm: { type: 'decimal', readonly: true },
  totalDriveMinutes: { type: 'integer', readonly: true },
  unscheduledCount: { type: 'integer', readonly: true },
  dispatchedAt: { type: 'datetime', readonly: true },
  dispatchedByUserId: { type: 'many2one', reference: 'users' },
}
const partsFields: FM = {
  workOrderId: { type: 'many2one', reference: 'fsm_work_orders' },
  visitId: { type: 'many2one', reference: 'fsm_service_visits' },
  sequence: { type: 'integer' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  serialNumber: { type: 'string' }, lotId: { type: 'many2one', reference: 'ops_stock_lots' },
  quantity: { type: 'decimal' }, sourceLocationId: { type: 'many2one', reference: 'ops_stock_locations' },
  consumedFromVan: { type: 'boolean' }, unitCost: { type: 'decimal' }, totalCost: { type: 'decimal' },
  state: { type: 'enum' }, consumedAt: { type: 'datetime' },
  consumedByTechnicianId: { type: 'many2one', reference: 'fsm_technicians' },
}
const skillFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  skillCategory: { type: 'string' },
  parentSkillId: { type: 'many2one', reference: 'fsm_skills' },
  requiresCertification: { type: 'boolean' }, certificationAuthority: { type: 'string' },
  isActive: { type: 'boolean' }, sequence: { type: 'integer' },
}
const contractFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  contractKind: { type: 'enum' },
  customerContactId: { type: 'many2one', reference: 'contacts' },
  siteCity: { type: 'string' }, startDate: { type: 'date' }, endDate: { type: 'date' },
  autoRenew: { type: 'boolean' }, renewalTermMonths: { type: 'integer' },
  visitCadence: { type: 'enum' }, nextVisitDueDate: { type: 'date' },
  includedVisitsPerYear: { type: 'integer' }, visitsUsedThisYear: { type: 'integer', readonly: true },
  slaResponseHours: { type: 'integer' }, slaResolutionHours: { type: 'integer' },
  currencyCode: { type: 'string' }, contractValue: { type: 'decimal' },
  invoiceCadence: { type: 'enum' }, state: { type: 'enum' },
}

export const allFsmViews = [
  ...auto('fsmworkorder', 'FsmWorkOrder', woFields, 'state'),
  ...auto('fsmworkorderline', 'FsmWorkOrderLine', wolFields, 'lineKind'),
  ...auto('fsmtechnician', 'FsmTechnician', techFields, 'currentStatus'),
  ...auto('fsmservicevisit', 'FsmServiceVisit', visitFields, 'state'),
  ...auto('fsmdispatchrun', 'FsmDispatchRun', dispatchFields, 'state'),
  ...auto('fsmpartsconsumption', 'FsmPartsConsumption', partsFields, 'state'),
  ...auto('fsmskill', 'FsmSkill', skillFields),
  ...auto('fsmservicecontract', 'FsmServiceContract', contractFields, 'state'),
]
export { allFsmViews as allViews }
