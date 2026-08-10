type FM = Record<string, any>
const MOD = 'maintenance'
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
      card: { header: f.code ? 'code' : (f.title ? 'title' : (f.name ? 'name' : 'id')), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const catFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  parentCategoryId: { type: 'many2one', reference: 'maint_equipment_categories' },
  domain: { type: 'enum' }, criticality: { type: 'enum' },
  defaultPmIntervalDays: { type: 'integer' }, color: { type: 'color' }, icon: { type: 'string' },
  sequence: { type: 'integer' }, isActive: { type: 'boolean' },
}
const equipFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  categoryId: { type: 'many2one', reference: 'maint_equipment_categories' },
  parentEquipmentId: { type: 'many2one', reference: 'maint_equipment' },
  capitalAssetId: { type: 'many2one', reference: 'acc_capital_assets' },
  fleetVehicleId: { type: 'many2one', reference: 'ops_fleet_vehicles' },
  serialNumber: { type: 'string' }, manufacturer: { type: 'string' }, modelName: { type: 'string' },
  purchaseDate: { type: 'date' }, commissionDate: { type: 'date' },
  warrantyExpiresAt: { type: 'date' }, locationName: { type: 'string' }, siteName: { type: 'string' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  assignedTeamId: { type: 'many2one', reference: 'maint_teams' },
  assignedTechnicianId: { type: 'many2one', reference: 'hr_employees' },
  criticality: { type: 'enum' }, condition: { type: 'enum' }, state: { type: 'enum' },
  meterKind: { type: 'enum' }, meterCurrentReading: { type: 'decimal' }, meterUnit: { type: 'string' },
  nextPmDueDate: { type: 'date', readonly: true }, lastMaintenanceDate: { type: 'date', readonly: true },
  mtbfHours: { type: 'decimal', readonly: true }, mttrHours: { type: 'decimal', readonly: true },
  downtimeHoursLast30d: { type: 'decimal', readonly: true },
  availabilityPctLast30d: { type: 'decimal', readonly: true },
  openRequestsCount: { type: 'integer', readonly: true },
  purchaseCost: { type: 'decimal' }, currencyCode: { type: 'string' },
  tags: { type: 'tags' }, isActive: { type: 'boolean' },
}
const teamFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  teamKind: { type: 'enum' }, shift: { type: 'enum' }, siteName: { type: 'string' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  leadTechnicianId: { type: 'many2one', reference: 'hr_employees' },
  contactEmail: { type: 'string' }, contactPhone: { type: 'string' },
  color: { type: 'color' }, isActive: { type: 'boolean' },
}
const planFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  equipmentId: { type: 'many2one', reference: 'maint_equipment' },
  appliesToCategoryId: { type: 'many2one', reference: 'maint_equipment_categories' },
  teamId: { type: 'many2one', reference: 'maint_teams' },
  triggerKind: { type: 'enum' }, intervalDays: { type: 'integer' },
  intervalMeterAmount: { type: 'decimal' }, intervalMeterUnit: { type: 'string' },
  workKind: { type: 'enum' }, priority: { type: 'enum' },
  estimatedDurationMinutes: { type: 'integer' }, instructions: { type: 'text' },
  leadTimeDays: { type: 'integer' },
  lastTriggeredAt: { type: 'datetime', readonly: true },
  nextTriggerDate: { type: 'date', readonly: true },
  timesTriggered: { type: 'integer', readonly: true }, isActive: { type: 'boolean' },
}
const requestFields: FM = {
  code: { type: 'string' }, title: { type: 'string' }, description: { type: 'text' },
  equipmentId: { type: 'many2one', reference: 'maint_equipment' },
  planId: { type: 'many2one', reference: 'maint_plans' },
  requestKind: { type: 'enum' }, priority: { type: 'enum' }, state: { type: 'enum' },
  raisedByEmployeeId: { type: 'many2one', reference: 'hr_employees' },
  raisedAt: { type: 'datetime', readonly: true },
  teamId: { type: 'many2one', reference: 'maint_teams' },
  assignedTechnicianId: { type: 'many2one', reference: 'hr_employees' },
  scheduledStart: { type: 'datetime' }, scheduledEnd: { type: 'datetime' },
  actualStart: { type: 'datetime', readonly: true }, actualEnd: { type: 'datetime', readonly: true },
  laborHours: { type: 'decimal' }, downtimeHours: { type: 'decimal' }, causesDowntime: { type: 'boolean' },
  rootCause: { type: 'enum' }, failureMode: { type: 'string' },
  workPerformed: { type: 'text' }, findings: { type: 'text' }, recommendations: { type: 'text' },
  laborCost: { type: 'decimal', readonly: true }, partsCost: { type: 'decimal', readonly: true },
  contractorCost: { type: 'decimal' }, totalCost: { type: 'decimal', readonly: true },
  currencyCode: { type: 'string' },
  purchaseOrderId: { type: 'many2one', reference: 'ops_purchase_orders' },
  verifiedByUserId: { type: 'many2one', reference: 'users' },
  verifiedAt: { type: 'datetime', readonly: true },
  customerSatisfactionRating: { type: 'integer' }, tags: { type: 'tags' },
}
const meterFields: FM = {
  equipmentId: { type: 'many2one', reference: 'maint_equipment' },
  readingValue: { type: 'decimal' }, readingUnit: { type: 'string' },
  readingAt: { type: 'datetime' }, meterKind: { type: 'enum' }, source: { type: 'enum' },
  readByEmployeeId: { type: 'many2one', reference: 'hr_employees' },
  deltaSincePrevious: { type: 'decimal', readonly: true },
  crossedPlanThreshold: { type: 'boolean', readonly: true },
  triggeredRequestId: { type: 'many2one', reference: 'maint_requests' },
  notes: { type: 'string' },
}
const partsFields: FM = {
  requestId: { type: 'many2one', reference: 'maint_requests' },
  equipmentId: { type: 'many2one', reference: 'maint_equipment' },
  productId: { type: 'many2one', reference: 'products' },
  partCode: { type: 'string' }, partName: { type: 'string' },
  quantity: { type: 'decimal' }, unitOfMeasure: { type: 'string' },
  unitCost: { type: 'decimal' }, totalCost: { type: 'decimal' }, currencyCode: { type: 'string' },
  consumptionKind: { type: 'enum' }, isWarrantyItem: { type: 'boolean' }, warrantyMonths: { type: 'integer' },
  oldPartSerialNumber: { type: 'string' }, newPartSerialNumber: { type: 'string' },
  sourcedFromWarehouseId: { type: 'many2one', reference: 'ops_warehouses' },
  consumedAt: { type: 'datetime' },
  consumedByEmployeeId: { type: 'many2one', reference: 'hr_employees' },
  notes: { type: 'string' },
}

export const allMaintenanceViews = [
  ...auto('maintequipmentcategory', 'MaintEquipmentCategory', catFields, 'domain'),
  ...auto('maintequipment', 'MaintEquipment', equipFields, 'state'),
  ...auto('maintteam', 'MaintTeam', teamFields, 'shift'),
  ...auto('maintplan', 'MaintPlan', planFields, 'triggerKind'),
  ...auto('maintrequest', 'MaintRequest', requestFields, 'state'),
  ...auto('maintmeterreading', 'MaintMeterReading', meterFields, 'meterKind'),
  ...auto('maintpartsconsumption', 'MaintPartsConsumption', partsFields, 'consumptionKind'),
]
export { allMaintenanceViews as allViews }
