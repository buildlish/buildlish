import { BaseModel, Model } from '@buildlish/core'

/**
 * MaintMeterReading — append-only log of meter values (hours, km,
 * cycles). Drives meter-based plan triggering and is the basis for
 * MTBF / availability analytics.
 */
@Model({ tableName: 'maint_meter_readings', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class MaintMeterReading extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    equipmentId: { type: 'uuid', required: true, reference: { table: 'maint_equipment', field: 'id', onDelete: 'CASCADE' } },
    readingValue: { type: 'decimal', required: true, precision: 18, scale: 4 },
    readingUnit: { type: 'string', length: 30 },
    readingAt: { type: 'datetime', required: true, default: 'NOW()' },
    meterKind: {
      type: 'enum', enumName: 'maint_meter_reading_kind_enum',
      enum: ['hours', 'kilometres', 'miles', 'cycles', 'units_produced', 'starts', 'kwh', 'temperature_c', 'vibration_mm_s', 'pressure_bar', 'oil_quality_index', 'custom'],
      required: true, default: 'hours',
    },
    source: {
      type: 'enum', enumName: 'maint_meter_reading_source_enum',
      enum: ['manual_entry', 'mobile_app', 'iot_sensor', 'plc_scan', 'scada_pull', 'odometer_sync', 'csv_import', 'api'],
      default: 'manual_entry',
    },
    readByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    readByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    deltaSincePrevious: { type: 'decimal', precision: 18, scale: 4 },
    crossedPlanThreshold: { type: 'boolean', default: false },
    triggeredRequestId: { type: 'uuid', reference: { table: 'maint_requests', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['equipmentId', 'readingAt'] },
    { columns: ['meterKind', 'readingAt'] },
  ]
}
