/**
 * operations.fleet views — vehicles, drivers, assignments, maintenance,
 * fuel, odometer, incidents, insurance.
 */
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
  id: string, model: string, cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'operations.fleet', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'operations.fleet', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'operations.fleet', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const vehicleFields: FieldMap = {
  code:               { type: 'string',   string: 'Code' },
  name:               { type: 'string',   string: 'Name' },
  plateNumber:        { type: 'string',   string: 'Plate' },
  vehicleType:        { type: 'enum',     string: 'Type' },
  ownership:          { type: 'enum',     string: 'Ownership' },
  make:               { type: 'string',   string: 'Make' },
  model:              { type: 'string',   string: 'Model' },
  year:               { type: 'integer',  string: 'Year' },
  fuelType:           { type: 'enum',     string: 'Fuel' },
  maxWeightKg:        { type: 'decimal',  string: 'Max kg' },
  maxVolumeM3:        { type: 'decimal',  string: 'Max m³' },
  warehouseId:        { type: 'many2one', string: 'Home WH',  reference: 'ops_warehouses' },
  primaryDriverId:    { type: 'many2one', string: 'Driver',   reference: 'ops_drivers' },
  registrationExpiry: { type: 'date',     string: 'Reg expires' },
  insuranceExpiry:    { type: 'date',     string: 'Insurance expires' },
  inspectionExpiry:   { type: 'date',     string: 'Inspection expires' },
  currentOdometerKm:  { type: 'decimal',  string: 'Odometer',     readonly: true },
  fuelLevelPercent:   { type: 'decimal',  string: 'Fuel %',       readonly: true },
  state:              { type: 'enum',     string: 'Status' },
  photoUrl:           { type: 'image',    string: 'Photo' },
}

const driverFields: FieldMap = {
  code:             { type: 'string',   string: 'Code' },
  name:             { type: 'string',   string: 'Name' },
  driverType:       { type: 'enum',     string: 'Type' },
  phone:            { type: 'string',   string: 'Phone' },
  email:            { type: 'string',   string: 'Email' },
  photoUrl:         { type: 'image',    string: 'Photo' },
  employeeId:       { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
  licenceNumber:    { type: 'string',   string: 'Licence #' },
  licenceClass:     { type: 'string',   string: 'Class' },
  licenceExpiresAt: { type: 'date',     string: 'Expires' },
  primaryVehicleId: { type: 'many2one', string: 'Vehicle', reference: 'ops_vehicles' },
  status:           { type: 'enum',     string: 'Status' },
  averageRating:    { type: 'decimal',  string: 'Rating', readonly: true },
  onTimePercent:    { type: 'decimal',  string: 'On-time %', readonly: true },
}

const assignmentFields: FieldMap = {
  vehicleId:           { type: 'many2one', string: 'Vehicle',  reference: 'ops_vehicles' },
  driverId:            { type: 'many2one', string: 'Driver',   reference: 'ops_drivers' },
  assignmentType:      { type: 'enum',     string: 'Type' },
  startedAt:           { type: 'datetime', string: 'Started' },
  endedAt:             { type: 'datetime', string: 'Ended' },
  plannedEndAt:        { type: 'datetime', string: 'Planned end' },
  startOdometerKm:     { type: 'decimal',  string: 'Start odo' },
  endOdometerKm:       { type: 'decimal',  string: 'End odo' },
  startConditionNotes: { type: 'text',     string: 'Start notes' },
  endConditionNotes:   { type: 'text',     string: 'End notes' },
  approvedById:        { type: 'many2one', string: 'Approver', reference: 'users' },
  state:               { type: 'enum',     string: 'Status' },
  notes:               { type: 'text',     string: 'Notes' },
}

const scheduleFields: FieldMap = {
  code:                    { type: 'string',   string: 'Code' },
  name:                    { type: 'string',   string: 'Name' },
  serviceType:             { type: 'enum',     string: 'Service' },
  vehicleId:               { type: 'many2one', string: 'Vehicle',  reference: 'ops_vehicles' },
  vehicleType:             { type: 'string',   string: 'Vehicle type' },
  intervalKm:              { type: 'integer',  string: 'Every km' },
  intervalDays:            { type: 'integer',  string: 'Every days' },
  intervalEngineHours:     { type: 'integer',  string: 'Every hrs' },
  warnBeforeKm:            { type: 'integer',  string: 'Warn before km' },
  warnBeforeDays:          { type: 'integer',  string: 'Warn before days' },
  estimatedDurationHours:  { type: 'decimal',  string: 'Est hours' },
  estimatedCost:           { type: 'decimal',  string: 'Est cost' },
  currencyCode:            { type: 'string',   string: 'Currency' },
  preferredVendorId:       { type: 'many2one', string: 'Vendor',   reference: 'contacts' },
  lastCompletedAt:         { type: 'datetime', string: 'Last done',     readonly: true },
  lastCompletedOdometerKm: { type: 'decimal',  string: 'Last done km',  readonly: true },
  nextDueAt:               { type: 'date',     string: 'Next due',      readonly: true },
  nextDueOdometerKm:       { type: 'decimal',  string: 'Next due km',   readonly: true },
  sequence:                { type: 'integer',  string: 'Seq' },
  isActive:                { type: 'boolean',  string: 'Active' },
  description:             { type: 'text',     string: 'Description' },
  notes:                   { type: 'text',     string: 'Notes' },
}

const workOrderFields: FieldMap = {
  name:                   { type: 'string',   string: 'Number' },
  title:                  { type: 'string',   string: 'Title' },
  vehicleId:              { type: 'many2one', string: 'Vehicle',     reference: 'ops_vehicles' },
  scheduleId:             { type: 'many2one', string: 'Schedule',    reference: 'ops_maintenance_schedules' },
  source:                 { type: 'enum',     string: 'Source' },
  priority:               { type: 'enum',     string: 'Priority' },
  reportedById:           { type: 'many2one', string: 'Reporter',    reference: 'users' },
  reportedAt:             { type: 'datetime', string: 'Reported at' },
  assignedTechnicianId:   { type: 'many2one', string: 'Technician',  reference: 'users' },
  vendorId:               { type: 'many2one', string: 'Vendor',      reference: 'contacts' },
  workshopName:           { type: 'string',   string: 'Workshop' },
  scheduledAt:            { type: 'datetime', string: 'Scheduled' },
  startedAt:              { type: 'datetime', string: 'Started' },
  completedAt:            { type: 'datetime', string: 'Completed' },
  estimatedDurationHours: { type: 'decimal',  string: 'Est hours' },
  actualDurationHours:    { type: 'decimal',  string: 'Actual hours' },
  odometerAtServiceKm:    { type: 'decimal',  string: 'Odo at service' },
  engineHoursAtService:   { type: 'decimal',  string: 'Engine hrs at service' },
  labourCost:             { type: 'decimal',  string: 'Labour' },
  partsCost:              { type: 'decimal',  string: 'Parts' },
  otherCost:              { type: 'decimal',  string: 'Other' },
  totalCost:              { type: 'decimal',  string: 'Total cost' },
  currencyCode:           { type: 'string',   string: 'Currency' },
  currencyId:             { type: 'many2one', string: 'Currency',    reference: 'currencies' },
  vendorBillId:           { type: 'many2one', string: 'Vendor bill', reference: 'ops_vendor_bills' },
  warrantyClaimNumber:    { type: 'string',   string: 'Warranty #' },
  isWarrantyCovered:      { type: 'boolean',  string: 'Warranty' },
  state:                  { type: 'enum',     string: 'Status' },
  downtimeHours:          { type: 'decimal',  string: 'Downtime' },
  requiresReinspection:   { type: 'boolean',  string: 'Re-inspection' },
  reinspectionPassed:     { type: 'boolean',  string: 'Re-inspection ok' },
  description:            { type: 'text',     string: 'Description' },
  symptomNotes:           { type: 'text',     string: 'Symptoms' },
  workPerformedNotes:     { type: 'text',     string: 'Work done' },
  notes:                  { type: 'text',     string: 'Notes' },
  tags:                   { type: 'tags',     string: 'Tags' },
}

const fuelLogFields: FieldMap = {
  vehicleId:               { type: 'many2one', string: 'Vehicle',  reference: 'ops_vehicles' },
  driverId:                { type: 'many2one', string: 'Driver',   reference: 'ops_drivers' },
  fueledAt:                { type: 'datetime', string: 'When' },
  stationName:             { type: 'string',   string: 'Station' },
  stationCity:             { type: 'string',   string: 'City' },
  fuelType:                { type: 'enum',     string: 'Fuel type' },
  quantity:                { type: 'decimal',  string: 'Qty' },
  quantityUom:             { type: 'string',   string: 'UoM' },
  unitPrice:               { type: 'decimal',  string: 'Unit $' },
  totalAmount:             { type: 'decimal',  string: 'Total $' },
  currencyCode:            { type: 'string',   string: 'Currency' },
  currencyId:              { type: 'many2one', string: 'Currency', reference: 'currencies' },
  odometerKm:              { type: 'decimal',  string: 'Odo (km)' },
  distanceSinceLastFillKm: { type: 'decimal',  string: 'Δ km', readonly: true },
  consumptionPer100Km:     { type: 'decimal',  string: 'L/100km', readonly: true },
  isFullTank:              { type: 'boolean',  string: 'Full tank' },
  paymentMethod:           { type: 'enum',     string: 'Payment' },
  fuelCardNumber:          { type: 'string',   string: 'Card #' },
  receiptNumber:           { type: 'string',   string: 'Receipt #' },
  receiptUrl:              { type: 'string',   string: 'Receipt' },
  source:                  { type: 'enum',     string: 'Source' },
  flaggedReason:           { type: 'string',   string: 'Flag',     readonly: true },
  isApproved:              { type: 'boolean',  string: 'Approved' },
  approverId:              { type: 'many2one', string: 'Approver', reference: 'users' },
  approvedAt:              { type: 'datetime', string: 'Approved at' },
  co2Kg:                   { type: 'decimal',  string: 'CO₂ kg',   readonly: true },
  notes:                   { type: 'text',     string: 'Notes' },
}

const odometerFields: FieldMap = {
  vehicleId:     { type: 'many2one', string: 'Vehicle', reference: 'ops_vehicles' },
  readingKm:     { type: 'decimal',  string: 'Reading (km)' },
  engineHours:   { type: 'decimal',  string: 'Engine hrs' },
  readAt:        { type: 'datetime', string: 'When' },
  readById:      { type: 'many2one', string: 'Read by', reference: 'users' },
  source:        { type: 'enum',     string: 'Source' },
  photoUrl:      { type: 'image',    string: 'Photo' },
  isValidated:   { type: 'boolean',  string: 'Validated' },
  isAnomalous:   { type: 'boolean',  string: 'Anomalous' },
  anomalyReason: { type: 'string',   string: 'Anomaly' },
  latitude:      { type: 'decimal',  string: 'Lat' },
  longitude:     { type: 'decimal',  string: 'Lng' },
  notes:         { type: 'text',     string: 'Notes' },
}

const incidentFields: FieldMap = {
  name:                   { type: 'string',   string: 'Number' },
  title:                  { type: 'string',   string: 'Title' },
  incidentType:           { type: 'enum',     string: 'Type' },
  severity:               { type: 'enum',     string: 'Severity' },
  vehicleId:              { type: 'many2one', string: 'Vehicle', reference: 'ops_vehicles' },
  driverId:               { type: 'many2one', string: 'Driver',  reference: 'ops_drivers' },
  thirdPartyName:         { type: 'string',   string: '3rd party name' },
  thirdPartyPhone:        { type: 'string',   string: '3rd party phone' },
  thirdPartyVehiclePlate: { type: 'string',   string: '3rd party plate' },
  thirdPartyInsurer:      { type: 'string',   string: '3rd party insurer' },
  occurredAt:             { type: 'datetime', string: 'Occurred at' },
  reportedAt:             { type: 'datetime', string: 'Reported at' },
  reportedById:           { type: 'many2one', string: 'Reporter', reference: 'users' },
  locationAddress:        { type: 'text',     string: 'Address' },
  latitude:               { type: 'decimal',  string: 'Lat' },
  longitude:              { type: 'decimal',  string: 'Lng' },
  weatherConditions:      { type: 'string',   string: 'Weather' },
  roadConditions:         { type: 'string',   string: 'Road' },
  policeReportNumber:     { type: 'string',   string: 'Police report #' },
  policeStation:          { type: 'string',   string: 'Police station' },
  citationNumber:         { type: 'string',   string: 'Citation #' },
  fineAmount:             { type: 'decimal',  string: 'Fine' },
  citationPaidAt:         { type: 'date',     string: 'Citation paid' },
  injuriesCount:          { type: 'integer',  string: 'Injuries' },
  fatalitiesCount:        { type: 'integer',  string: 'Fatalities' },
  damageDescription:      { type: 'text',     string: 'Damage' },
  estimatedRepairCost:    { type: 'decimal',  string: 'Est repair $' },
  actualRepairCost:       { type: 'decimal',  string: 'Actual repair $' },
  isVehicleTotalLoss:     { type: 'boolean',  string: 'Total loss' },
  insurancePolicyId:      { type: 'many2one', string: 'Policy',  reference: 'ops_fleet_insurance_policies' },
  claimNumber:            { type: 'string',   string: 'Claim #' },
  claimAmountFiled:       { type: 'decimal',  string: 'Claim filed' },
  claimAmountSettled:     { type: 'decimal',  string: 'Claim settled' },
  claimStatus:            { type: 'enum',     string: 'Claim' },
  workOrderId:            { type: 'many2one', string: 'Work order', reference: 'ops_maintenance_work_orders' },
  state:                  { type: 'enum',     string: 'Status' },
  resolutionNotes:        { type: 'text',     string: 'Resolution' },
  resolvedAt:             { type: 'datetime', string: 'Resolved at' },
  closedAt:               { type: 'datetime', string: 'Closed at' },
  dashcamUrl:             { type: 'string',   string: 'Dashcam' },
  description:            { type: 'text',     string: 'Description' },
  notes:                  { type: 'text',     string: 'Notes' },
  tags:                   { type: 'tags',     string: 'Tags' },
}

const insuranceFields: FieldMap = {
  name:                 { type: 'string',   string: 'Name' },
  policyNumber:         { type: 'string',   string: 'Policy #' },
  insurerName:          { type: 'string',   string: 'Insurer' },
  insurerPartnerId:     { type: 'many2one', string: 'Insurer partner', reference: 'contacts' },
  brokerName:           { type: 'string',   string: 'Broker' },
  brokerPartnerId:      { type: 'many2one', string: 'Broker partner',  reference: 'contacts' },
  insurerContactPhone:  { type: 'string',   string: 'Phone' },
  insurerContactEmail:  { type: 'string',   string: 'Email' },
  claimHotline:         { type: 'string',   string: 'Claim hotline' },
  coverageType:         { type: 'enum',     string: 'Coverage' },
  coverageDescription:  { type: 'text',     string: 'Coverage desc' },
  vehicleId:            { type: 'many2one', string: 'Vehicle',   reference: 'ops_vehicles' },
  coversWholeFleet:     { type: 'boolean',  string: 'Fleet-wide' },
  companyId:            { type: 'many2one', string: 'Company',   reference: 'companies' },
  startDate:            { type: 'date',     string: 'Starts' },
  endDate:              { type: 'date',     string: 'Ends' },
  autoRenew:            { type: 'boolean',  string: 'Auto renew' },
  premiumAmount:        { type: 'decimal',  string: 'Premium' },
  premiumCurrencyCode:  { type: 'string',   string: 'Currency' },
  currencyId:           { type: 'many2one', string: 'Currency',  reference: 'currencies' },
  paymentFrequency:     { type: 'enum',     string: 'Frequency' },
  deductibleAmount:     { type: 'decimal',  string: 'Deductible' },
  coverageLimit:        { type: 'decimal',  string: 'Coverage limit' },
  claimCount:           { type: 'integer',  string: 'Claims',     readonly: true },
  totalClaimsPaid:      { type: 'decimal',  string: 'Claims paid', readonly: true },
  state:                { type: 'enum',     string: 'Status' },
  activatedAt:          { type: 'datetime', string: 'Activated at' },
  cancelledAt:          { type: 'datetime', string: 'Cancelled at' },
  cancellationReason:   { type: 'string',   string: 'Cancellation reason' },
  policyDocumentUrl:    { type: 'string',   string: 'Policy doc' },
  description:          { type: 'text',     string: 'Description' },
  notes:                { type: 'text',     string: 'Notes' },
  tags:                 { type: 'tags',     string: 'Tags' },
}

export const allViews = [
  ...auto('opsveh',  'Vehicle',  vehicleFields, {
    orderBy: ['code'],
    filters: [
      { id: 'available',     name: 'Available',      domain: [['state', '=', 'available']] },
      { id: 'on_route',      name: 'On route',       domain: [['state', '=', 'on_route']] },
      { id: 'maintenance',   name: 'Maintenance',    domain: [['state', '=', 'maintenance']] },
      { id: 'reg_expiring',  name: 'Reg expiring',   domain: [['registrationExpiry', '<=', '{today_plus_30}']] },
      { id: 'ins_expiring',  name: 'Insurance expiring', domain: [['insuranceExpiry', '<=', '{today_plus_30}']] },
      { id: 'insp_expiring', name: 'Inspection expiring', domain: [['inspectionExpiry', '<=', '{today_plus_30}']] },
    ],
    smartButtons: [
      { label: 'Assignments',     icon: 'user-check',   model: 'ops_vehicle_assignments',     domain: [['vehicleId', '=', '{id}']] },
      { label: 'Schedules',       icon: 'calendar-clock', model: 'ops_maintenance_schedules', domain: [['vehicleId', '=', '{id}']] },
      { label: 'Work orders',     icon: 'wrench',       model: 'ops_maintenance_work_orders', domain: [['vehicleId', '=', '{id}']] },
      { label: 'Fuel logs',       icon: 'fuel',         model: 'ops_fuel_logs',               domain: [['vehicleId', '=', '{id}']] },
      { label: 'Odometer',        icon: 'gauge',        model: 'ops_odometer_readings',       domain: [['vehicleId', '=', '{id}']] },
      { label: 'Incidents',       icon: 'alert-triangle', model: 'ops_incident_reports',      domain: [['vehicleId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['code', 'plateNumber', 'vehicleType', 'primaryDriverId', 'fuelLevelPercent'], header: 'code', subtitle: 'plateNumber' },
  }),
  ...auto('opsdrv',  'Driver',   driverFields, {
    orderBy: ['name'],
    filters: [
      { id: 'available', name: 'Available', domain: [['status', '=', 'available']] },
      { id: 'on_route',  name: 'On route',  domain: [['status', '=', 'on_route']] },
      { id: 'off_duty',  name: 'Off duty',  domain: [['status', '=', 'off_duty']] },
      { id: 'lic_exp',   name: 'Licence expiring', domain: [['licenceExpiresAt', '<=', '{today_plus_30}']] },
    ],
    smartButtons: [
      { label: 'Assignments', icon: 'user-check',     model: 'ops_vehicle_assignments', domain: [['driverId', '=', '{id}']] },
      { label: 'Incidents',   icon: 'alert-triangle', model: 'ops_incident_reports',    domain: [['driverId', '=', '{id}']] },
      { label: 'Fuel logs',   icon: 'fuel',           model: 'ops_fuel_logs',           domain: [['driverId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'status', cardFields: ['name', 'phone', 'driverType', 'primaryVehicleId', 'averageRating'], header: 'name', subtitle: 'phone' },
  }),
  ...auto('opsasn',  'VehicleAssignment', assignmentFields, {
    orderBy: ['-startedAt'],
    filters: [
      { id: 'active', name: 'Active', domain: [['state', '=', 'active']] },
      { id: 'ended',  name: 'Ended',  domain: [['state', '=', 'ended']] },
    ],
    actions: ['asn_end'],
  }),
  ...auto('opsmsch', 'MaintenanceSchedule', scheduleFields, {
    orderBy: ['nextDueAt', 'sequence'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
      { id: 'due',    name: 'Due',    domain: [['nextDueAt', '<=', '{today_plus_30}']] },
    ],
    smartButtons: [
      { label: 'Work orders', icon: 'wrench', model: 'ops_maintenance_work_orders', domain: [['scheduleId', '=', '{id}']] },
    ],
  }),
  ...auto('opswo',   'MaintenanceWorkOrder', workOrderFields, {
    orderBy: ['-scheduledAt'],
    filters: [
      { id: 'scheduled',       name: 'Scheduled',       domain: [['state', '=', 'scheduled']] },
      { id: 'in_progress',     name: 'In progress',     domain: [['state', '=', 'in_progress']] },
      { id: 'awaiting_parts',  name: 'Awaiting parts',  domain: [['state', '=', 'awaiting_parts']] },
      { id: 'completed',       name: 'Completed',       domain: [['state', '=', 'completed']] },
      { id: 'urgent',          name: 'Urgent',          domain: [['priority', 'in', ['urgent', 'safety_critical']]] },
      { id: 'today',           name: 'Today',           domain: [['scheduledAt', '>=', '{today}'], ['scheduledAt', '<', '{today_plus_1}']] },
    ],
    actions: ['wo_schedule', 'wo_start', 'wo_complete', 'wo_cancel'],
    listActions: ['wo_complete'],
    kanban: { groupBy: 'state', cardFields: ['name', 'title', 'vehicleId', 'priority', 'scheduledAt', 'totalCost'], header: 'name', subtitle: 'title' },
  }),
  ...auto('opsfuel', 'FuelLog', fuelLogFields, {
    orderBy: ['-fueledAt'],
    filters: [
      { id: 'unapproved',  name: 'Unapproved',  domain: [['isApproved', '=', false]] },
      { id: 'flagged',     name: 'Flagged',     domain: [['flaggedReason', '!=', null]] },
      { id: 'this_month',  name: 'This month',  domain: [['fueledAt', '>=', '{month_start}']] },
    ],
  }),
  ...auto('opsodo',  'OdometerReading', odometerFields, {
    orderBy: ['-readAt'],
    filters: [
      { id: 'anomalous', name: 'Anomalous', domain: [['isAnomalous', '=', true]] },
      { id: 'today',     name: 'Today',     domain: [['readAt', '>=', '{today}']] },
    ],
  }),
  ...auto('opsinc',  'IncidentReport', incidentFields, {
    orderBy: ['-occurredAt'],
    filters: [
      { id: 'reported',       name: 'Reported',         domain: [['state', '=', 'reported']] },
      { id: 'investigation',  name: 'Under investigation', domain: [['state', '=', 'under_investigation']] },
      { id: 'high_severity',  name: 'High severity',    domain: [['severity', 'in', ['high', 'critical']]] },
      { id: 'open_claims',    name: 'Open claims',      domain: [['claimStatus', 'in', ['pending', 'submitted', 'in_review']]] },
      { id: 'this_month',     name: 'This month',       domain: [['occurredAt', '>=', '{month_start}']] },
    ],
    actions: ['inc_investigate', 'inc_resolve', 'inc_close'],
    kanban: { groupBy: 'state', cardFields: ['name', 'incidentType', 'severity', 'vehicleId', 'driverId', 'occurredAt'], header: 'name', subtitle: 'incidentType' },
  }),
  ...auto('opsins',  'FleetInsurancePolicy', insuranceFields, {
    orderBy: ['endDate'],
    filters: [
      { id: 'active',   name: 'Active',   domain: [['state', '=', 'active']] },
      { id: 'expiring', name: 'Expiring (30d)', domain: [['endDate', '<=', '{today_plus_30}'], ['state', '=', 'active']] },
      { id: 'expired',  name: 'Expired',  domain: [['state', '=', 'expired']] },
    ],
    actions: ['ins_activate', 'ins_expiring', 'ins_cancel'],
    smartButtons: [
      { label: 'Incidents', icon: 'alert-triangle', model: 'ops_incident_reports', domain: [['insurancePolicyId', '=', '{id}']] },
    ],
  }),
]
