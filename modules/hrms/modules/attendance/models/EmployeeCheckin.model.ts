import { BaseModel, Model } from '@buildlish/core'

/**
 * Employee check-in — RAW event from biometric device / app /
 * geofence. Distinct from `hr_attendances` (the computed daily
 * record). Multiple check-ins per day collapse into one Attendance
 * via deduplication by employeeId + workDate.
 *
 * Stores device + location proof so attendance disputes have a
 * defensible audit trail.
 */
@Model({
  tableName: 'hr_employee_checkins',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeCheckin extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    attendanceId: { type: 'uuid', reference: { table: 'hr_attendances', field: 'id', onDelete: 'SET NULL' } },
    shiftId: { type: 'uuid', reference: { table: 'hr_shifts', field: 'id', onDelete: 'SET NULL' } },

    eventAt: { type: 'datetime', required: true },
    workDate: { type: 'date', required: true },
    direction: {
      type: 'enum',
      enumName: 'hr_emp_checkin_direction_enum',
      enum: ['in', 'out', 'break_start', 'break_end', 'lunch_start', 'lunch_end'],
      required: true,
    },

    source: {
      type: 'enum',
      enumName: 'hr_emp_checkin_source_enum',
      enum: ['biometric_device', 'face_recognition', 'rfid_card', 'mobile_app', 'web_app', 'sms', 'voice_call', 'manual_entry_by_hr', 'manual_entry_self', 'kiosk', 'door_access_system', 'slack_bot', 'teams_bot', 'imported_csv', 'integration_api', 'punch_card'],
      required: true,
    },
    attendanceDeviceId: { type: 'uuid', reference: { table: 'hr_attendance_devices', field: 'id', onDelete: 'SET NULL' } },
    deviceEnrolmentId: { type: 'uuid', reference: { table: 'hr_employee_device_enrolments', field: 'id', onDelete: 'SET NULL' } },
    deviceId: { type: 'string', length: 100 },
    deviceLabel: { type: 'string', length: 200 },
    matchScore: { type: 'decimal', precision: 5, scale: 2 },
    livenessScore: { type: 'decimal', precision: 5, scale: 2 },
    bodyTemperatureCelsius: { type: 'decimal', precision: 4, scale: 1 },
    wearingMaskDetected: { type: 'boolean' },
    sourceIpAddress: { type: 'string', length: 60 },
    sourceUserAgent: { type: 'string', length: 500 },

    geoLatitude: { type: 'decimal', precision: 10, scale: 7 },
    geoLongitude: { type: 'decimal', precision: 10, scale: 7 },
    geoAccuracyMeters: { type: 'decimal', precision: 10, scale: 2 },
    geoLocationLabel: { type: 'string', length: 200 },
    isWithinGeofence: { type: 'boolean' },
    geofenceCode: { type: 'string', length: 100 },

    selfieUrl: { type: 'string', length: 500 },
    biometricSignatureHash: { type: 'string', length: 256 },

    isLate: { type: 'boolean' },
    minutesLate: { type: 'integer' },
    isOutsideHours: { type: 'boolean' },
    isSuspicious: { type: 'boolean', default: false },
    suspiciousReason: { type: 'string', length: 300 },
    isDuplicateDetected: { type: 'boolean', default: false },

    processedAt: { type: 'datetime' },
    processingNote: { type: 'string', length: 300 },
    state: {
      type: 'enum',
      enumName: 'hr_emp_checkin_state_enum',
      enum: ['captured', 'processed', 'rejected', 'duplicate', 'requires_review', 'archived'],
      default: 'captured',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'eventAt'] },
    { columns: ['workDate', 'direction'] },
    { columns: ['attendanceId'] },
    { columns: ['source'] },
    { columns: ['state'] },
  ]
}
