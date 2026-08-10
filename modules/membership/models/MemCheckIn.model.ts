import { BaseModel, Model } from '@buildlish/core'

/**
 * MemCheckIn — visit log. One row per scan / tap / manual log of a
 * member entering (or using) a facility, class, or partner location.
 * Drives access-control reporting, frequency analytics, and
 * benefit-credit deduction.
 */
@Model({ tableName: 'mem_check_ins', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class MemCheckIn extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    membershipId: { type: 'uuid', required: true, reference: { table: 'mem_memberships', field: 'id', onDelete: 'CASCADE' } },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    leftAt: { type: 'datetime' },
    durationMinutes: { type: 'integer' },
    checkInKind: {
      type: 'enum', enumName: 'mem_check_in_kind_enum',
      enum: ['facility_entry', 'class_attendance', 'workshop_attendance', 'pool_session', 'spa_session', 'lounge_visit', 'guest_pass_use', 'partner_location_use', 'event_attendance', 'parking_use', 'storage_locker_use', 'merch_pickup', 'manual_admin_log'],
      required: true, default: 'facility_entry',
    },
    facilityName: { type: 'string', length: 200 },
    locationName: { type: 'string', length: 200 },
    accessMethod: {
      type: 'enum', enumName: 'mem_check_in_access_method_enum',
      enum: ['card_swipe', 'qr_scan', 'barcode_scan', 'rfid_tap', 'face_recognition', 'fingerprint', 'mobile_app', 'manual_entry', 'staff_assist', 'turnstile_auto'],
      default: 'qr_scan',
    },
    scannedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    scannedByDeviceId: { type: 'string', length: 200 },
    guestName: { type: 'string', length: 200 },
    isGuestPass: { type: 'boolean', default: false },
    classOrSessionName: { type: 'string', length: 200 },
    instructorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    benefitConsumedCode: { type: 'string', length: 60 },
    benefitCreditsConsumed: { type: 'decimal', precision: 9, scale: 4 },
    accepted: { type: 'boolean', default: true },
    rejectionReason: { type: 'string', length: 300 },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['membershipId', 'occurredAt'] },
    { columns: ['occurredAt'] },
    { columns: ['checkInKind', 'occurredAt'] },
    { columns: ['facilityName', 'occurredAt'] },
  ]
}
