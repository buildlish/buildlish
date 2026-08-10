import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Attendance device — single, unified record for ANY endpoint that
 * captures `EmployeeCheckin` events. One row per device regardless of
 * how it works:
 *   - camera / face recognition terminal
 *   - fingerprint scanner (optical / capacitive / ultrasonic)
 *   - iris / palm-vein / palm-print scanner
 *   - RFID / Mifare / NFC card reader
 *   - QR / tablet kiosk
 *   - mobile / web app install
 *   - door access controller / turnstile gate
 *   - voice / PIN keypad / smartwatch companion
 *
 * The `deviceKind` discriminator tells the UI + service layer which
 * sections of the schema to surface. Modality-specific fields
 * (camera optics, fingerprint sensor type, card frequency, mobile
 * app fingerprint, etc.) all live in this single table — nullable
 * everywhere else. Keeps queries simple, avoids polymorphic joins,
 * and means "list all devices" is a single read.
 */
@Model({
  tableName: 'hr_attendance_devices',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AttendanceDevice extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ─── Discriminator + form ──────────────────────────────────────
    deviceKind: {
      type: 'enum',
      enumName: 'hr_attendance_device_kind_enum',
      enum: ['camera', 'fingerprint_scanner', 'face_recognition_terminal', 'iris_scanner', 'palm_vein_scanner', 'palm_print_scanner', 'rfid_card_reader', 'mifare_card_reader', 'nfc_reader', 'hid_prox_reader', 'qr_kiosk', 'tablet_kiosk', 'mobile_app_install', 'web_app_install', 'door_access_controller', 'turnstile_gate', 'smartwatch_companion', 'voice_recognition', 'pin_keypad', 'badge_printer', 'multi_modal_terminal', 'gateway_only', 'other'],
      required: true,
    },
    formFactor: {
      type: 'enum',
      enumName: 'hr_attendance_device_form_factor_enum',
      enum: ['wall_mounted', 'desk_top', 'pole_mounted', 'ceiling_mounted', 'turnstile', 'handheld', 'tablet', 'smartphone', 'wearable', 'mobile_app', 'web_client', 'embedded_in_door', 'embedded_in_gate', 'gateway_only', 'cloud_only'],
    },
    supportedModalities: { type: 'jsonb' },
    supportedCheckinDirections: { type: 'jsonb' },
    capabilityTags: { type: 'jsonb' },

    // ─── Vendor + hardware identity ─────────────────────────────────
    vendor: {
      type: 'enum',
      enumName: 'hr_attendance_device_vendor_enum',
      enum: ['zkteco', 'suprema', 'hikvision', 'dahua', 'anviz', 'matrix', 'realtime', 'essl', 'syris', 'fingertec', 'idemia', 'morphowave', 'iris_id', 'futronic', 'crossmatch', 'integrated_biometrics', 'axis_communications', 'bosch_security', 'hid_global', 'apple', 'google', 'microsoft', 'samsung', 'sony', 'logitech', 'unifi', 'buildlish_native', 'custom', 'other'],
    },
    vendorProductLine: { type: 'string', length: 120 },
    modelNumber: { type: 'string', length: 120 },
    serialNumber: { type: 'string', length: 200 },
    macAddress: { type: 'string', length: 60 },
    imeiOrEsn: { type: 'string', length: 60 },
    firmwareVersion: { type: 'string', length: 60 },
    sdkVersion: { type: 'string', length: 60 },
    manufacturedYear: { type: 'integer' },
    purchaseDate: { type: 'date' },
    warrantyExpiryDate: { type: 'date' },
    assetTag: { type: 'string', length: 100 },

    // ─── Placement ──────────────────────────────────────────────────
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    locationCity: { type: 'string', length: 100 },
    locationCountry: { type: 'string', length: 100 },
    locationLabel: { type: 'string', length: 200 },
    physicalLocationDescription: { type: 'text' },
    floor: { type: 'string', length: 30 },
    door: { type: 'string', length: 30 },
    geofenceCode: { type: 'string', length: 100 },
    geoLatitude: { type: 'decimal', precision: 10, scale: 7 },
    geoLongitude: { type: 'decimal', precision: 10, scale: 7 },
    timezone: { type: 'string', length: 60 },
    mountHeightMeters: { type: 'decimal', precision: 5, scale: 2 },
    mountTiltDegrees: { type: 'decimal', precision: 5, scale: 2 },
    coverageAreaDescription: { type: 'string', length: 300 },

    // ─── Network + connectivity ─────────────────────────────────────
    connectivityKind: {
      type: 'enum',
      enumName: 'hr_attendance_device_connectivity_enum',
      enum: ['ethernet_lan', 'wifi', 'usb_host', 'rs485', 'rs232', 'gsm_cellular', 'lte', '5g', 'bluetooth', 'zigbee', 'lorawan', 'offline_sync', 'cloud_sdk', 'webhook_only'],
    },
    ipAddress: { type: 'string', length: 60 },
    portNumber: { type: 'integer' },
    cloudEndpointUrl: { type: 'string', length: 500 },
    cloudTenantId: { type: 'string', length: 200 },
    integrationKey: { type: 'string', length: 200 },
    sharedSecretHash: { type: 'string', length: 256 },
    tlsCertThumbprint: { type: 'string', length: 200 },
    secretRotatedAt: { type: 'datetime' },
    secretRotationFrequencyDays: { type: 'integer', default: 90 },
    requireTlsClientCert: { type: 'boolean', default: false },

    // ─── CAMERA-specific (cameras / face terminals / multi-modal) ──
    cameraSensorKind: {
      type: 'enum',
      enumName: 'hr_att_dev_camera_sensor_enum',
      enum: ['cmos', 'ccd', 'infrared_only', 'depth_3d', 'thermal', 'stereo', 'multi_spectral', 'lidar_fusion'],
    },
    resolutionWidthPx: { type: 'integer' },
    resolutionHeightPx: { type: 'integer' },
    frameRateFps: { type: 'integer' },
    lensFocalLengthMm: { type: 'decimal', precision: 6, scale: 2 },
    horizontalFovDegrees: { type: 'decimal', precision: 5, scale: 2 },
    verticalFovDegrees: { type: 'decimal', precision: 5, scale: 2 },
    apertureFNumber: { type: 'decimal', precision: 4, scale: 2 },
    supportsIr: { type: 'boolean', default: false },
    irRangeMeters: { type: 'decimal', precision: 5, scale: 2 },
    supportsLowLight: { type: 'boolean', default: false },
    supportsWdr: { type: 'boolean', default: false },
    supportsThermal: { type: 'boolean', default: false },
    supportsDepth: { type: 'boolean', default: false },
    autoFocusKind: {
      type: 'enum',
      enumName: 'hr_att_dev_autofocus_enum',
      enum: ['fixed', 'continuous', 'phase_detect', 'contrast_detect', 'hybrid', 'time_of_flight'],
    },
    maxFacesPerFrame: { type: 'integer' },
    maxRecognitionDistanceMeters: { type: 'decimal', precision: 5, scale: 2 },
    capturesSnapshotOnEvent: { type: 'boolean' },
    snapshotStorageUrl: { type: 'string', length: 500 },
    snapshotRetentionDays: { type: 'integer' },
    videoStreamingEnabled: { type: 'boolean', default: false },
    videoStreamingProtocol: {
      type: 'enum',
      enumName: 'hr_att_dev_streaming_protocol_enum',
      enum: ['none', 'rtsp', 'webrtc', 'hls', 'rtmp', 'mjpeg', 'onvif_profile_s', 'custom'],
    },
    streamingUrl: { type: 'string', length: 500 },
    onvifSupported: { type: 'boolean', default: false },
    privacyMaskingZones: { type: 'jsonb' },
    privacyLensCover: { type: 'boolean', default: false },

    // ─── FINGERPRINT-specific ───────────────────────────────────────
    fingerprintSensorKind: {
      type: 'enum',
      enumName: 'hr_att_dev_fp_sensor_enum',
      enum: ['optical', 'capacitive', 'ultrasonic', 'thermal', 'pressure_sensitive', 'multispectral'],
    },
    fingerprintTemplateAlgorithm: { type: 'string', length: 100 },
    fingerprintTemplateSizeBytes: { type: 'integer' },
    fingerprintImageResolutionDpi: { type: 'integer' },
    fingerprintImageSizePx: { type: 'string', length: 30 },
    fingerprintMaxFingersPerEmployee: { type: 'integer' },
    fingerprintSupportsLatentDetection: { type: 'boolean', default: false },

    // ─── IRIS / PALM-specific ───────────────────────────────────────
    irisCaptureWavelengthNm: { type: 'integer' },
    irisCaptureDistanceMeters: { type: 'decimal', precision: 5, scale: 2 },
    palmVeinNirWavelengthNm: { type: 'integer' },
    palmPrintScanArea: { type: 'string', length: 60 },

    // ─── CARD / RFID / NFC-specific ─────────────────────────────────
    cardFrequency: {
      type: 'enum',
      enumName: 'hr_att_dev_card_freq_enum',
      enum: ['lf_125khz', 'hf_13_56mhz', 'uhf_860_960mhz', 'nfc_only', 'multi_frequency'],
    },
    cardSupportedTypes: { type: 'jsonb' },
    cardReadRangeCm: { type: 'decimal', precision: 6, scale: 2 },
    cardSupportsWrite: { type: 'boolean', default: false },
    cardSupportsEncryption: { type: 'boolean', default: false },
    cardTamperDetectionEnabled: { type: 'boolean', default: false },

    // ─── KEYPAD / PIN-specific ──────────────────────────────────────
    pinLengthMin: { type: 'integer' },
    pinLengthMax: { type: 'integer' },
    pinHashingAlgorithm: { type: 'string', length: 60 },
    keypadHasDuressCode: { type: 'boolean', default: false },

    // ─── QR / KIOSK-specific ────────────────────────────────────────
    qrCodeKind: {
      type: 'enum',
      enumName: 'hr_att_dev_qr_kind_enum',
      enum: ['static_employee_card', 'rotating_timed', 'one_time_use', 'signed_jwt_token', 'custom'],
    },
    qrCodeRotationSeconds: { type: 'integer' },
    kioskScreenSizeInches: { type: 'decimal', precision: 4, scale: 2 },
    kioskUiTheme: { type: 'string', length: 60 },

    // ─── MOBILE / WEB APP-specific ──────────────────────────────────
    mobileAppPlatform: {
      type: 'enum',
      enumName: 'hr_att_dev_mobile_platform_enum',
      enum: ['ios', 'ipados', 'android', 'huawei_harmony', 'progressive_web_app', 'web_browser'],
    },
    mobileAppVersion: { type: 'string', length: 30 },
    mobileAppBundleId: { type: 'string', length: 200 },
    mobileAppInstanceFingerprint: { type: 'string', length: 256 },
    mobileOsVersion: { type: 'string', length: 30 },
    mobileSupportsPlatformBiometrics: { type: 'boolean', default: false },
    mobilePushNotificationToken: { type: 'string', length: 500 },
    mobileWalletPassEnabled: { type: 'boolean', default: false },
    webBrowserUserAgent: { type: 'string', length: 500 },
    webBrowserFingerprint: { type: 'string', length: 256 },
    bindToPhoneNumber: { type: 'string', length: 60 },
    bindToEmail: { type: 'string', length: 200 },

    // ─── DOOR / TURNSTILE-specific ──────────────────────────────────
    doorControllerProtocol: {
      type: 'enum',
      enumName: 'hr_att_dev_door_protocol_enum',
      enum: ['wiegand_26', 'wiegand_34', 'wiegand_37', 'osdp', 'bacnet', 'modbus_tcp', 'rs485_proprietary', 'tcpip_native', 'mqtt'],
    },
    doorRelayCount: { type: 'integer' },
    doorOpenDurationMs: { type: 'integer' },
    turnstileBidirectional: { type: 'boolean', default: false },
    accessRoleIds: { type: 'jsonb' },
    pairedExitDeviceId: { type: 'uuid', reference: { table: 'hr_attendance_devices', field: 'id', onDelete: 'SET NULL' } },

    // ─── VOICE-specific ─────────────────────────────────────────────
    voiceMicrophoneArraySize: { type: 'integer' },
    voiceLanguageCodes: { type: 'jsonb' },
    voiceNoiseCancellation: { type: 'boolean', default: false },

    // ─── Recognition pipeline (common to camera/fp/iris/voice) ─────
    recognitionEngine: {
      type: 'enum',
      enumName: 'hr_att_dev_recognition_engine_enum',
      enum: ['vendor_native', 'open_source_model', 'cloud_api', 'custom_ml', 'none'],
    },
    recognitionAlgorithmName: { type: 'string', length: 100 },
    recognitionAlgorithmVersion: { type: 'string', length: 30 },
    matchThresholdPercent: { type: 'decimal', precision: 5, scale: 2 },
    falseAcceptRateExpected: { type: 'decimal', precision: 9, scale: 7 },
    falseRejectRateExpected: { type: 'decimal', precision: 9, scale: 7 },
    livenessDetectionKind: {
      type: 'enum',
      enumName: 'hr_att_dev_liveness_kind_enum',
      enum: ['none', 'passive_2d', 'passive_3d', 'active_blink', 'active_smile', 'active_head_turn', 'depth_sensor', 'thermal_pattern', 'multi_factor'],
      default: 'none',
    },
    antiSpoofingScoreThreshold: { type: 'decimal', precision: 5, scale: 2 },
    onDeviceAiAccelerator: {
      type: 'enum',
      enumName: 'hr_att_dev_ai_accelerator_enum',
      enum: ['none', 'cpu_only', 'gpu', 'npu', 'tpu_edge', 'hailo', 'movidius', 'jetson', 'custom_asic'],
      default: 'none',
    },
    averageMatchTimeMs: { type: 'integer' },

    // ─── Enrolment + capacity (common across modalities) ───────────
    maxEnrolments: { type: 'integer' },
    currentEnrolmentCount: { type: 'integer', default: 0 },
    maxTemplatesPerEmployee: { type: 'integer', default: 2 },
    enrolmentMode: {
      type: 'enum',
      enumName: 'hr_attendance_device_enrolment_mode_enum',
      enum: ['on_device', 'remote_via_sdk', 'mobile_capture', 'hr_assisted', 'self_service', 'mixed'],
      default: 'on_device',
    },
    requiresEnrolment: { type: 'boolean', default: true },

    // ─── Scope + enforcement ────────────────────────────────────────
    appliesToEmployeeIds: { type: 'jsonb' },
    appliesToDepartmentIds: { type: 'jsonb' },
    appliesToShiftIds: { type: 'jsonb' },
    isPrimary: { type: 'boolean', default: false },
    allowAnonymousAccess: { type: 'boolean', default: false },
    enforceLivenessDetection: { type: 'boolean', default: false },
    enforceGeofence: { type: 'boolean', default: false },
    enforceTemperatureCheck: { type: 'boolean', default: false },
    enforceMaskDetection: { type: 'boolean', default: false },
    enforceTwoFactor: { type: 'boolean', default: false },

    // ─── Operation hours ───────────────────────────────────────────
    operatingHoursStart: { type: 'string', length: 8 },
    operatingHoursEnd: { type: 'string', length: 8 },
    activeOnDays: { type: 'jsonb' },
    autoCloseDailyAt: { type: 'string', length: 8 },

    // ─── Sync + telemetry ──────────────────────────────────────────
    syncMode: {
      type: 'enum',
      enumName: 'hr_attendance_device_sync_mode_enum',
      enum: ['push_realtime', 'push_webhook', 'pull_polling', 'periodic_batch', 'manual_pull', 'offline_periodic'],
      default: 'push_realtime',
    },
    pollIntervalSeconds: { type: 'integer' },
    lastHeartbeatAt: { type: 'datetime' },
    lastSyncedAt: { type: 'datetime' },
    lastSyncedEventAt: { type: 'datetime' },
    eventsCapturedLifetime: { type: 'bigint', default: 0 },
    eventsCapturedToday: { type: 'integer', default: 0 },
    eventsPendingUpload: { type: 'integer', default: 0 },
    failedSyncCount: { type: 'integer', default: 0 },
    lastErrorMessage: { type: 'string', length: 500 },
    lastErrorAt: { type: 'datetime' },

    storageUsedPercent: { type: 'decimal', precision: 5, scale: 2 },
    storageCapacityRecords: { type: 'integer' },
    batteryLevelPercent: { type: 'integer' },
    batteryLastSeenAt: { type: 'datetime' },
    cpuTemperatureCelsius: { type: 'decimal', precision: 5, scale: 2 },
    isOnline: { type: 'boolean', default: true },
    healthStatus: {
      type: 'enum',
      enumName: 'hr_attendance_device_health_enum',
      enum: ['healthy', 'degraded', 'offline', 'maintenance_due', 'failed', 'unknown'],
      default: 'unknown',
    },
    offlineSince: { type: 'datetime' },

    // ─── Custodian + maintenance ───────────────────────────────────
    custodianEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    itContactEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    lastMaintenanceDate: { type: 'date' },
    nextMaintenanceDueDate: { type: 'date' },
    maintenanceCadenceMonths: { type: 'integer' },
    lastCalibratedAt: { type: 'datetime' },
    requiresRecalibrationAt: { type: 'datetime' },

    // ─── Privacy + audit ───────────────────────────────────────────
    privacyNoticeShown: { type: 'boolean', default: true },
    biometricRetentionDays: { type: 'integer' },
    gdprConsentRequired: { type: 'boolean', default: false },
    auditLogEnabled: { type: 'boolean', default: true },

    // ─── Misc ──────────────────────────────────────────────────────
    iconUrl: { type: 'string', length: 500 },
    purchasePrice: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    insuredUntil: { type: 'date' },
    integrationNotes: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_attendance_device_state_enum',
      enum: ['provisioning', 'active', 'paused', 'maintenance', 'offline', 'retired', 'lost_stolen', 'returned_to_vendor', 'archived'],
      default: 'provisioning',
      required: true,
    },
    activatedAt: { type: 'datetime' },
    retiredAt: { type: 'datetime' },
    retirementReason: { type: 'string', length: 300 },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['deviceKind'] },
    { columns: ['vendor'] },
    { columns: ['serialNumber'] },
    { columns: ['macAddress'] },
    { columns: ['locationCity', 'locationCountry'] },
    { columns: ['state'] },
    { columns: ['healthStatus'] },
    { columns: ['isOnline'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const d: any = await (this as any).findById(id)
      if (!d || d.state === 'active') continue
      await (this as any).update(id, { state: 'active', activatedAt: new Date(), isOnline: true })
      eventBus.emit('attendance_device:activated', { id, ...d })
    }
    return { effect: 'reload' as const, message: `${ids.length} device(s) activated`, type: 'success' as const }
  }

  static async actionMarkOffline(ids: string[]) {
    for (const id of ids) {
      const d: any = await (this as any).findById(id)
      if (!d || d.healthStatus === 'offline') continue
      await (this as any).update(id, { healthStatus: 'offline', isOnline: false, offlineSince: new Date() })
      eventBus.emit('attendance_device:offline', { id, ...d })
    }
    return { effect: 'reload' as const, message: `${ids.length} device(s) marked offline`, type: 'warning' as const }
  }

  static async actionRotateSecret(ids: string[]) {
    for (const id of ids) {
      const d: any = await (this as any).findById(id)
      if (!d) continue
      await (this as any).update(id, { secretRotatedAt: new Date() })
      eventBus.emit('attendance_device:secret_rotated', { id, ...d })
    }
    return { effect: 'reload' as const, message: `${ids.length} secret(s) rotated`, type: 'info' as const }
  }

  static async actionRetire(ids: string[]) {
    for (const id of ids) {
      const d: any = await (this as any).findById(id)
      if (!d || d.state === 'retired') continue
      await (this as any).update(id, { state: 'retired', retiredAt: new Date(), isOnline: false })
      eventBus.emit('attendance_device:retired', { id, ...d })
    }
    return { effect: 'reload' as const, message: `${ids.length} device(s) retired`, type: 'warning' as const }
  }
}
