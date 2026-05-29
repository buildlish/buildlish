import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Attendance request — regularisation workflow when the recorded
 * attendance is missing / wrong / needs adjustment. Common cases:
 * forgot to punch out, biometric failed, worked off-site without
 * check-in, on-call hours, overtime claim.
 */
@Model({
  tableName: 'hr_attendance_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AttendanceRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    attendanceId: { type: 'uuid', reference: { table: 'hr_attendances', field: 'id', onDelete: 'SET NULL' } },

    requestKind: {
      type: 'enum',
      enumName: 'hr_attendance_request_kind_enum',
      enum: ['missing_check_in', 'missing_check_out', 'incorrect_time', 'forgot_to_punch', 'biometric_failed', 'worked_offsite', 'work_from_home', 'on_call_claim', 'overtime_claim', 'shift_change', 'partial_day', 'comp_off_eligible', 'correction', 'other'],
      required: true,
    },
    workDate: { type: 'date', required: true },
    requestedCheckIn: { type: 'datetime' },
    requestedCheckOut: { type: 'datetime' },
    actualCheckIn: { type: 'datetime' },
    actualCheckOut: { type: 'datetime' },
    requestedHours: { type: 'decimal', precision: 6, scale: 2 },
    approvedHours: { type: 'decimal', precision: 6, scale: 2 },

    reason: { type: 'text' },
    evidenceUrl: { type: 'string', length: 500 },
    locationLabel: { type: 'string', length: 200 },
    projectCode: { type: 'string', length: 100 },

    isOvertimeRequest: { type: 'boolean', default: false },
    overtimeKind: {
      type: 'enum',
      enumName: 'hr_attendance_request_ot_kind_enum',
      enum: ['weekday_evening', 'weekend', 'public_holiday', 'on_call', 'emergency', 'project_critical'],
    },
    overtimeMultiplier: { type: 'decimal', precision: 4, scale: 2 },

    submittedAt: { type: 'datetime' },
    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    rejectedReason: { type: 'string', length: 300 },

    state: {
      type: 'enum',
      enumName: 'hr_attendance_request_state_enum',
      enum: ['draft', 'submitted', 'manager_approved', 'hr_approved', 'applied', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'workDate'] },
    { columns: ['managerEmployeeId'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      const next: Record<string, string> = { submitted: 'manager_approved', manager_approved: 'hr_approved' }
      if (!next[r.state]) continue
      await (this as any).update(id, { state: next[r.state] })
      eventBus.emit('attendance_request:approved', { id, from: r.state, to: next[r.state] })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) advanced`, type: 'success' as const }
  }
}
