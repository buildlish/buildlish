import { BaseModel, Model } from '@buildlish/core'

/**
 * Driver — a person authorised to operate fleet vehicles or run
 * delivery routes (own vehicle or assigned).
 *
 * Soft-linked to `users` and `hr_employees` so an internal employee
 * and an external 3PL contractor can coexist in the same registry.
 */
@Model({
  tableName: 'ops_drivers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Driver extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },

    // Identity links
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Employment classification
    driverType: {
      type: 'enum',
      enumName: 'ops_driver_type_enum',
      enum: ['employee', 'contractor', 'third_party', 'gig'],
      default: 'employee',
    },

    // Contact
    phone: { type: 'string', length: 50 },
    secondaryPhone: { type: 'string', length: 50 },
    email: { type: 'string', length: 200 },
    emergencyContact: { type: 'string', length: 200 },
    emergencyPhone: { type: 'string', length: 50 },

    // Personal
    photoUrl: { type: 'string', length: 500 },
    birthDate: { type: 'date' },
    nationalId: { type: 'string', length: 60 },
    nationality: { type: 'string', length: 100 },

    // Licence
    licenceNumber: { type: 'string', length: 100 },
    licenceClass: { type: 'string', length: 60 },                            // 'A' | 'B' | 'CDL-A' | etc.
    licenceCountry: { type: 'string', length: 3 },
    licenceIssuedAt: { type: 'date' },
    licenceExpiresAt: { type: 'date' },
    licenceUrl: { type: 'string', length: 500 },                             // scan

    // Assignment
    homeWarehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    primaryVehicleId: { type: 'uuid', reference: { table: 'ops_vehicles', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Capacity / preferences
    maxDailyStops: { type: 'integer' },
    maxDailyHours: { type: 'decimal', precision: 4, scale: 2 },
    preferredZoneIds: { type: 'jsonb' },                                     // [zoneId, ...]
    canHandleHazmat: { type: 'boolean', default: false },
    canHandleCod: { type: 'boolean', default: true },
    canSign: { type: 'boolean', default: true },                             // can collect signatures

    // Performance (refreshed by aggregations)
    completedStopsCount: { type: 'integer', default: 0 },
    failedStopsCount: { type: 'integer', default: 0 },
    averageRating: { type: 'decimal', precision: 3, scale: 2 },
    onTimePercent: { type: 'decimal', precision: 5, scale: 2 },

    // Live status
    status: {
      type: 'enum',
      enumName: 'ops_driver_status_enum',
      enum: ['available', 'on_route', 'on_break', 'off_duty', 'sick', 'suspended', 'terminated'],
      default: 'available',
      required: true,
    },
    currentLat: { type: 'decimal', precision: 10, scale: 7 },
    currentLng: { type: 'decimal', precision: 10, scale: 7 },
    lastSeenAt: { type: 'datetime' },

    // Banking (for gig / contractor payouts)
    bankAccountIban: { type: 'string', length: 60 },
    bankName: { type: 'string', length: 200 },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['userId'] },
    { columns: ['employeeId'] },
    { columns: ['status'] },
    { columns: ['homeWarehouseId'] },
    { columns: ['licenceExpiresAt'] },
  ]
}
