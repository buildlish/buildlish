import { BaseModel, Model } from '@buildlish/core'

/**
 * Odometer Reading — point-in-time vehicle distance reading.
 *
 * Sources: manual driver entry, fuel-log capture, route-completion
 * hook, telematics integration (GPS box, OBD-II dongle, OEM API).
 *
 * Maintenance-schedule due dates and economy calculations all read
 * from this table — `Vehicle.currentOdometerKm` is a denormalised
 * cache of the latest valid reading.
 */
@Model({
  tableName: 'ops_odometer_readings',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OdometerReading extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    vehicleId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_vehicles', field: 'id', onDelete: 'CASCADE' },
    },

    readingKm: { type: 'decimal', precision: 14, scale: 2, required: true },
    engineHours: { type: 'decimal', precision: 10, scale: 2 },
    readAt: { type: 'datetime', required: true },
    readById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Source / trust
    source: {
      type: 'enum',
      enumName: 'ops_odometer_source_enum',
      enum: ['manual', 'mobile_app', 'fuel_log', 'route_completion', 'maintenance_wo', 'inspection', 'telematics', 'obd', 'oem_api', 'photo_ocr'],
      default: 'manual',
    },
    photoUrl: { type: 'string', length: 500 },                               // dashboard photo for audit

    // Validation flags
    isValidated: { type: 'boolean', default: false },
    isAnomalous: { type: 'boolean', default: false },                        // odometer rollback / spike detected
    anomalyReason: { type: 'string', length: 200 },

    // GPS at time of reading (for telematics)
    latitude: { type: 'decimal', precision: 10, scale: 7 },
    longitude: { type: 'decimal', precision: 10, scale: 7 },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['vehicleId', 'readAt'] },
    { columns: ['source'] },
    { columns: ['isAnomalous'] },
  ]
}
