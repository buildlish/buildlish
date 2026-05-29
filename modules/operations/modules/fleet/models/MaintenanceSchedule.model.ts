import { BaseModel, Model } from '@buildlish/core'

/**
 * Maintenance Schedule — recurring preventive-maintenance rule for a
 * vehicle or vehicle type.
 *
 * Triggers (any/all): every N km, every N months, every N engine-hours.
 * The scheduling engine reads these rows nightly and creates due
 * `MaintenanceWorkOrder` rows when a threshold is crossed.
 */
@Model({
  tableName: 'ops_maintenance_schedules',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MaintenanceSchedule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },                  // 'Engine oil change'
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // Scope — either specific vehicle or a vehicle-type rule
    vehicleId: { type: 'uuid', reference: { table: 'ops_vehicles', field: 'id', onDelete: 'CASCADE' } },
    vehicleType: { type: 'string', length: 60 },                            // applies to all of this type when vehicleId is null

    // Service definition
    serviceType: {
      type: 'enum',
      enumName: 'ops_maintenance_service_type_enum',
      enum: ['oil_change', 'tire_rotation', 'brake_service', 'inspection', 'battery', 'belts', 'filters', 'transmission', 'major_service', 'safety_check', 'emissions_test', 'other'],
      default: 'oil_change',
    },

    // Triggers
    intervalKm: { type: 'integer' },                                        // every N km
    intervalDays: { type: 'integer' },                                      // every N calendar days
    intervalEngineHours: { type: 'integer' },                               // every N engine-hours
    warnBeforeKm: { type: 'integer' },                                      // create WO this many km before due
    warnBeforeDays: { type: 'integer' },

    // Defaults for generated work orders
    estimatedDurationHours: { type: 'decimal', precision: 6, scale: 2 },
    estimatedCost: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    preferredVendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Last completion (refreshed by WO completion hook)
    lastCompletedAt: { type: 'datetime' },
    lastCompletedOdometerKm: { type: 'decimal', precision: 14, scale: 2 },
    nextDueAt: { type: 'date' },
    nextDueOdometerKm: { type: 'decimal', precision: 14, scale: 2 },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['vehicleId'] },
    { columns: ['nextDueAt'] },
    { columns: ['isActive'] },
  ]
}
