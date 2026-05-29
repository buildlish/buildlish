import { BaseModel, Model } from '@buildlish/core'

/**
 * Vehicle — a truck, van, motorcycle, or other moving unit in the
 * fleet. Carries the capacity numbers used by the routing optimiser
 * and the registration / inspection dates the operations team must
 * keep current.
 */
@Model({
  tableName: 'ops_vehicles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Vehicle extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },     // internal asset code
    description: { type: 'text' },

    // Identification
    plateNumber: { type: 'string', length: 50 },
    vinNumber: { type: 'string', length: 60 },
    fleetNumber: { type: 'string', length: 60 },

    // Classification
    vehicleType: {
      type: 'enum',
      enumName: 'ops_vehicle_type_enum',
      enum: ['motorcycle', 'car', 'van', 'pickup', 'truck', 'trailer', 'container', 'forklift', 'ship', 'plane', 'other'],
      default: 'van',
    },
    ownership: {
      type: 'enum',
      enumName: 'ops_vehicle_ownership_enum',
      enum: ['owned', 'leased', 'rented', 'contractor'],
      default: 'owned',
    },

    // Make / model / year
    make: { type: 'string', length: 100 },
    model: { type: 'string', length: 100 },
    year: { type: 'integer' },
    color: { type: 'string', length: 60 },
    fuelType: {
      type: 'enum',
      enumName: 'ops_vehicle_fuel_type_enum',
      enum: ['gasoline', 'diesel', 'electric', 'hybrid', 'cng', 'lpg'],
    },

    // Capacity (drives routing optimiser)
    maxWeightKg: { type: 'decimal', precision: 12, scale: 4 },
    maxVolumeM3: { type: 'decimal', precision: 12, scale: 4 },
    maxPallets: { type: 'integer' },
    maxParcels: { type: 'integer' },
    lengthCm: { type: 'integer' },
    widthCm: { type: 'integer' },
    heightCm: { type: 'integer' },

    // Special features
    isRefrigerated: { type: 'boolean', default: false },
    isHazmatCertified: { type: 'boolean', default: false },
    hasLiftgate: { type: 'boolean', default: false },
    hasGpsTracker: { type: 'boolean', default: false },
    gpsTrackerId: { type: 'string', length: 100 },

    // Home base
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    homeLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Current driver assignment
    primaryDriverId: { type: 'uuid', reference: { table: 'ops_drivers', field: 'id', onDelete: 'SET NULL' } },

    // Compliance dates
    registrationNumber: { type: 'string', length: 100 },
    registrationExpiry: { type: 'date' },
    insurancePolicyNumber: { type: 'string', length: 100 },
    insuranceExpiry: { type: 'date' },
    inspectionExpiry: { type: 'date' },
    lastInspectionAt: { type: 'date' },

    // Telemetry (refreshed by GPS integration)
    currentLat: { type: 'decimal', precision: 10, scale: 7 },
    currentLng: { type: 'decimal', precision: 10, scale: 7 },
    currentSpeedKph: { type: 'decimal', precision: 6, scale: 2 },
    currentOdometerKm: { type: 'decimal', precision: 14, scale: 2 },
    fuelLevelPercent: { type: 'decimal', precision: 5, scale: 2 },
    lastTelemetryAt: { type: 'datetime' },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_vehicle_state_enum',
      enum: ['available', 'on_route', 'maintenance', 'out_of_service', 'retired'],
      default: 'available',
      required: true,
    },

    photoUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['plateNumber'] },
    { columns: ['vehicleType'] },
    { columns: ['state'] },
    { columns: ['warehouseId'] },
    { columns: ['primaryDriverId'] },
  ]
}
