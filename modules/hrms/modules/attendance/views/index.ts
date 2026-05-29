/**
 * hrms.attendance views — shifts, attendance sessions, rosters.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.attendance', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.attendance', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.attendance', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const shiftFields: FieldMap = {
  code:                       { type: 'string',  string: 'Code' },
  name:                       { type: 'string',  string: 'Name' },
  startTime:                  { type: 'string',  string: 'Start' },
  endTime:                    { type: 'string',  string: 'End' },
  crossesMidnight:            { type: 'boolean', string: 'Crosses midnight' },
  breakMinutes:               { type: 'integer', string: 'Break (min)' },
  paidBreakMinutes:           { type: 'integer', string: 'Paid break (min)' },
  workDaysMask:               { type: 'integer', string: 'Workdays mask' },
  lateGraceMinutes:           { type: 'integer', string: 'Late grace' },
  earlyDepartureGraceMinutes: { type: 'integer', string: 'Early grace' },
  overtimeAfterMinutes:       { type: 'integer', string: 'OT after' },
  overtimeMultiplier:         { type: 'decimal', string: 'OT multiplier' },
  timezone:                   { type: 'string',  string: 'Timezone' },
  color:                      { type: 'color',   string: 'Color' },
  isActive:                   { type: 'boolean', string: 'Active' },
  description:                { type: 'text',    string: 'Description' },
}

const attendanceFields: FieldMap = {
  employeeId:            { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
  shiftId:               { type: 'many2one', string: 'Shift',    reference: 'hr_shifts' },
  workDate:              { type: 'date',     string: 'Date' },
  checkInAt:             { type: 'datetime', string: 'Check in' },
  checkOutAt:            { type: 'datetime', string: 'Check out' },
  workedMinutes:         { type: 'integer',  string: 'Worked (min)',  readonly: true },
  breakMinutes:          { type: 'integer',  string: 'Break (min)' },
  overtimeMinutes:       { type: 'integer',  string: 'OT (min)',      readonly: true },
  lateMinutes:           { type: 'integer',  string: 'Late (min)',    readonly: true },
  earlyDepartureMinutes: { type: 'integer',  string: 'Early (min)',   readonly: true },
  source:                { type: 'enum',     string: 'Source' },
  deviceId:              { type: 'string',   string: 'Device' },
  checkInLat:            { type: 'decimal',  string: 'In Lat' },
  checkInLng:            { type: 'decimal',  string: 'In Lng' },
  checkOutLat:           { type: 'decimal',  string: 'Out Lat' },
  checkOutLng:           { type: 'decimal',  string: 'Out Lng' },
  locationId:            { type: 'string',   string: 'Location' },
  state:                 { type: 'enum',     string: 'Status' },
  approverId:            { type: 'many2one', string: 'Approver',      reference: 'hr_employees' },
  approvedAt:            { type: 'datetime', string: 'Approved at' },
  rejectionReason:       { type: 'string',   string: 'Reason' },
  notes:                 { type: 'text',     string: 'Notes' },
}

const rosterFields: FieldMap = {
  name:                 { type: 'string',   string: 'Name' },
  employeeId:           { type: 'many2one', string: 'Employee', reference: 'hr_employees' },
  shiftId:              { type: 'many2one', string: 'Shift',    reference: 'hr_shifts' },
  startDate:            { type: 'date',     string: 'Start' },
  endDate:              { type: 'date',     string: 'End' },
  workDaysMaskOverride: { type: 'integer',  string: 'Workdays mask' },
  priority:             { type: 'integer',  string: 'Priority' },
  state:                { type: 'enum',     string: 'Status' },
  notes:                { type: 'text',     string: 'Notes' },
}

export const allHrmsAttendanceViews = [
  ...auto('hrshift', 'Shift', shiftFields, { orderBy: ['name'] }),
  ...auto('hratt',   'Attendance', attendanceFields, {
    orderBy: ['-workDate', '-checkInAt'],
    filters: [
      { id: 'open',     name: 'Open',     domain: [['state', '=', 'open']] },
      { id: 'closed',   name: 'Closed',   domain: [['state', '=', 'closed']] },
      { id: 'approved', name: 'Approved', domain: [['state', '=', 'approved']] },
      { id: 'rejected', name: 'Rejected', domain: [['state', '=', 'rejected']] },
      { id: 'late',     name: 'Late',     domain: [['lateMinutes', '>', 0]] },
      { id: 'today',    name: 'Today',    domain: [['workDate', '=', '{today}']] },
    ],
    actions: ['attendance_check_out', 'attendance_approve', 'attendance_reject'],
    listActions: ['attendance_check_out', 'attendance_approve'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'workDate', 'checkInAt', 'checkOutAt', 'workedMinutes'], header: 'employeeId', subtitle: 'workDate' },
  }),
  ...auto('hrrost',  'ShiftRoster', rosterFields, { orderBy: ['-startDate', 'employeeId'] }),
  ...auto('hreci', 'EmployeeCheckin', {
    employeeId:            { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
    attendanceId:          { type: 'many2one', string: 'Attendance', reference: 'hr_attendances' },
    shiftId:               { type: 'many2one', string: 'Shift',      reference: 'hr_shifts' },
    eventAt:               { type: 'datetime', string: 'Event at' },
    workDate:              { type: 'date',     string: 'Work date' },
    direction:             { type: 'enum',     string: 'Direction' },
    source:                { type: 'enum',     string: 'Source' },
    deviceId:              { type: 'string',   string: 'Device' },
    deviceLabel:           { type: 'string',   string: 'Device label' },
    sourceIpAddress:       { type: 'string',   string: 'IP' },
    geoLatitude:           { type: 'decimal',  string: 'Lat' },
    geoLongitude:          { type: 'decimal',  string: 'Lng' },
    geoAccuracyMeters:     { type: 'decimal',  string: 'Accuracy (m)' },
    geoLocationLabel:      { type: 'string',   string: 'Location' },
    isWithinGeofence:      { type: 'boolean',  string: 'In geofence' },
    geofenceCode:          { type: 'string',   string: 'Geofence' },
    selfieUrl:             { type: 'image',    string: 'Selfie' },
    isLate:                { type: 'boolean',  string: 'Late' },
    minutesLate:           { type: 'integer',  string: 'Late (m)' },
    isOutsideHours:        { type: 'boolean',  string: 'Outside hours' },
    isSuspicious:          { type: 'boolean',  string: 'Suspicious' },
    suspiciousReason:      { type: 'string',   string: 'Suspicious reason' },
    isDuplicateDetected:   { type: 'boolean',  string: 'Duplicate' },
    processedAt:           { type: 'datetime', string: 'Processed at',readonly: true },
    processingNote:        { type: 'string',   string: 'Note' },
    state:                 { type: 'enum',     string: 'Status' },
  }, {
    orderBy: ['-eventAt'],
    filters: [
      { id: 'mine',        name: 'Mine',        domain: [['employeeId', '=', '{me}']] },
      { id: 'today',       name: 'Today',       domain: [['workDate', '=', '{today}']] },
      { id: 'suspicious',  name: 'Suspicious',  domain: [['isSuspicious', '=', true]] },
      { id: 'duplicate',   name: 'Duplicates',  domain: [['isDuplicateDetected', '=', true]] },
      { id: 'outside_geo', name: 'Outside geo', domain: [['isWithinGeofence', '=', false]] },
    ],
  }),
  ...auto('hrareq', 'AttendanceRequest', {
    code:                { type: 'string',   string: 'Code' },
    employeeId:          { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
    managerEmployeeId:   { type: 'many2one', string: 'Manager',      reference: 'hr_employees' },
    attendanceId:        { type: 'many2one', string: 'Attendance',   reference: 'hr_attendances' },
    requestKind:         { type: 'enum',     string: 'Kind' },
    workDate:            { type: 'date',     string: 'Work date' },
    requestedCheckIn:    { type: 'datetime', string: 'Req check-in' },
    requestedCheckOut:   { type: 'datetime', string: 'Req check-out' },
    actualCheckIn:       { type: 'datetime', string: 'Actual check-in' },
    actualCheckOut:      { type: 'datetime', string: 'Actual check-out' },
    requestedHours:      { type: 'decimal',  string: 'Requested hours' },
    approvedHours:       { type: 'decimal',  string: 'Approved hours' },
    reason:              { type: 'text',     string: 'Reason' },
    evidenceUrl:         { type: 'string',   string: 'Evidence URL' },
    locationLabel:       { type: 'string',   string: 'Location' },
    projectCode:         { type: 'string',   string: 'Project' },
    isOvertimeRequest:   { type: 'boolean',  string: 'Overtime?' },
    overtimeKind:        { type: 'enum',     string: 'OT kind' },
    overtimeMultiplier:  { type: 'decimal',  string: 'OT multiplier' },
    submittedAt:         { type: 'datetime', string: 'Submitted',    readonly: true },
    managerApprovedAt:   { type: 'datetime', string: 'Mgr approved', readonly: true },
    hrApprovedAt:        { type: 'datetime', string: 'HR approved',  readonly: true },
    rejectedReason:      { type: 'string',   string: 'Rejected reason' },
    state:               { type: 'enum',     string: 'Status' },
    privateNotes:        { type: 'text',     string: 'Private notes' },
  }, {
    orderBy: ['-workDate'],
    filters: [
      { id: 'mine',     name: 'Mine',            domain: [['employeeId', '=', '{me}']] },
      { id: 'team',     name: 'My team',         domain: [['managerEmployeeId', '=', '{me}']] },
      { id: 'pending',  name: 'Pending',         domain: [['state', 'in', ['submitted', 'manager_approved']]] },
      { id: 'overtime', name: 'Overtime claims', domain: [['isOvertimeRequest', '=', true]] },
      { id: 'applied',  name: 'Applied',         domain: [['state', '=', 'applied']] },
    ],
    actions: ['attendance_request_approve'],
    kanban: { groupBy: 'state', cardFields: ['employeeId', 'requestKind', 'workDate', 'requestedHours', 'reason'], header: 'employeeId', subtitle: 'requestKind' },
  }),
]

export { allHrmsAttendanceViews as allViews }
