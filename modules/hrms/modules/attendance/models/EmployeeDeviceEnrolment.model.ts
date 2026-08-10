import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Employee device enrolment — per-employee, per-device, per-modality
 * enrolment record. Works for any modality: fingerprint template,
 * face template, iris pattern, RFID card, NFC token, PIN code, QR
 * code, mobile app install binding.
 *
 * Stores ONLY the irreversible hash / template reference issued by
 * the device — never the raw biometric. The actual template lives on
 * the device or in the vendor SDK; this record holds the metadata +
 * audit trail required for compliance (GDPR, biometric data laws).
 */
@Model({
  tableName: 'hr_employee_device_enrolments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeDeviceEnrolment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    deviceId: { type: 'uuid', required: true, reference: { table: 'hr_attendance_devices', field: 'id', onDelete: 'CASCADE' } },

    modality: {
      type: 'enum',
      enumName: 'hr_emp_device_modality_enum',
      enum: ['fingerprint', 'face', 'iris', 'palm_vein', 'palm_print', 'voice', 'signature', 'rfid_card', 'mifare_card', 'nfc_card', 'hid_prox_card', 'qr_code', 'pin_code', 'hand_geometry', 'gait', 'mobile_token', 'web_session', 'platform_biometric', 'other'],
      required: true,
    },
    subModality: { type: 'string', length: 60 },
    finger: {
      type: 'enum',
      enumName: 'hr_emp_device_finger_enum',
      enum: ['left_thumb', 'left_index', 'left_middle', 'left_ring', 'left_pinky', 'right_thumb', 'right_index', 'right_middle', 'right_ring', 'right_pinky', 'not_applicable'],
    },
    sequence: { type: 'integer', default: 10 },
    isPrimary: { type: 'boolean', default: false },

    // ─── Template / token reference (never the raw biometric) ──────
    deviceTemplateId: { type: 'string', length: 200 },
    deviceUserId: { type: 'string', length: 100 },
    templateAlgorithm: { type: 'string', length: 60 },
    templateVersion: { type: 'string', length: 30 },
    templateLengthBytes: { type: 'integer' },
    templateHash: { type: 'string', length: 256 },
    qualityScore: { type: 'decimal', precision: 5, scale: 2 },
    qualityBand: {
      type: 'enum',
      enumName: 'hr_emp_device_quality_band_enum',
      enum: ['excellent', 'good', 'acceptable', 'poor', 'rejected'],
    },
    falseRejectRateExpected: { type: 'decimal', precision: 8, scale: 6 },
    falseAcceptRateExpected: { type: 'decimal', precision: 8, scale: 6 },

    // ─── Card / token (non-biometric modalities) ──────────────────
    cardNumberMasked: { type: 'string', length: 60 },
    cardSerial: { type: 'string', length: 60 },
    cardFacilityCode: { type: 'string', length: 60 },
    cardTypeLabel: { type: 'string', length: 60 },
    pinCodeHash: { type: 'string', length: 256 },
    mobileTokenInstanceId: { type: 'string', length: 200 },
    qrCodePayloadHash: { type: 'string', length: 256 },

    // ─── Enrolment event ───────────────────────────────────────────
    enrolledByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    enrolledAt: { type: 'datetime' },
    enrolmentLocation: { type: 'string', length: 200 },
    enrolmentSessionRef: { type: 'string', length: 200 },
    enrolmentMethod: {
      type: 'enum',
      enumName: 'hr_emp_device_enrolment_method_enum',
      enum: ['on_device', 'sdk_capture', 'mobile_app', 'photo_upload', 'video_capture', 'imported_from_other_system', 'card_issued', 'hr_assisted'],
      default: 'on_device',
    },
    enrolmentAttemptCount: { type: 'integer', default: 1 },
    capturedSamplesCount: { type: 'integer' },
    enrolmentImageUrl: { type: 'string', length: 500 },
    livenessVerifiedAt: { type: 'datetime' },

    // ─── Consent + privacy ─────────────────────────────────────────
    consentRequired: { type: 'boolean', default: true },
    consentGivenAt: { type: 'datetime' },
    consentVersionAccepted: { type: 'string', length: 30 },
    consentDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    privacyPolicyAck: { type: 'boolean', default: false },
    requireGdprDeletionOnExit: { type: 'boolean', default: true },

    // ─── Usage stats ───────────────────────────────────────────────
    successfulMatchCount: { type: 'integer', default: 0 },
    failedMatchCount: { type: 'integer', default: 0 },
    lastSuccessfulMatchAt: { type: 'datetime' },
    lastFailedMatchAt: { type: 'datetime' },
    lastFailureReason: { type: 'string', length: 200 },
    averageMatchScore: { type: 'decimal', precision: 5, scale: 2 },

    // ─── Lifecycle ─────────────────────────────────────────────────
    activatedAt: { type: 'datetime' },
    deactivatedAt: { type: 'datetime' },
    expiresAt: { type: 'datetime' },
    requiresRecaptureAt: { type: 'datetime' },
    recapturedFromEnrolmentId: { type: 'uuid', reference: { table: 'hr_employee_device_enrolments', field: 'id', onDelete: 'SET NULL' } },
    revokedAt: { type: 'datetime' },
    revokedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    revokeReason: { type: 'string', length: 300 },
    deletedFromDeviceAt: { type: 'datetime' },
    deletionConfirmationRef: { type: 'string', length: 200 },

    state: {
      type: 'enum',
      enumName: 'hr_emp_device_enrolment_state_enum',
      enum: ['pending_capture', 'pending_quality_check', 'active', 'low_quality_recapture', 'paused', 'expired', 'revoked', 'deleted_from_device', 'archived'],
      default: 'pending_capture',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'deviceId', 'modality'] },
    { columns: ['deviceId', 'deviceTemplateId'] },
    { columns: ['employeeId', 'modality', 'isPrimary'] },
    { columns: ['cardSerial'] },
    { columns: ['state'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'active') continue
      await (this as any).update(id, { state: 'active', activatedAt: new Date() })
      eventBus.emit('device_enrolment:activated', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrolment(s) activated`, type: 'success' as const }
  }

  static async actionRevoke(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'revoked') continue
      await (this as any).update(id, { state: 'revoked', revokedAt: new Date() })
      eventBus.emit('device_enrolment:revoked', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrolment(s) revoked`, type: 'warning' as const }
  }

  static async actionMarkDeletedFromDevice(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'deleted_from_device') continue
      await (this as any).update(id, { state: 'deleted_from_device', deletedFromDeviceAt: new Date() })
      eventBus.emit('device_enrolment:deleted_from_device', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrolment(s) deleted from device`, type: 'info' as const }
  }
}
