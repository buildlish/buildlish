import { BaseModel, Model } from '@buildlish/core'

/**
 * Fuel Log — a single fill-up / charge event.
 *
 * Feeds:
 *   - cost-per-km reporting (fuel cost ÷ distance since last fill)
 *   - fraud detection (compare litres against tank capacity, alert on
 *     impossible volumes or back-to-back fills at distant stations)
 *   - sustainability reporting (CO₂ from fuelType × litres)
 *
 * `source` distinguishes manual driver entry, fuel-card import, and
 * gateway-pump telemetry — each has different trust levels.
 */
@Model({
  tableName: 'ops_fuel_logs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FuelLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    vehicleId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_vehicles', field: 'id', onDelete: 'CASCADE' },
    },
    driverId: { type: 'uuid', reference: { table: 'ops_drivers', field: 'id', onDelete: 'SET NULL' } },

    // When + where
    fueledAt: { type: 'datetime', required: true },
    stationName: { type: 'string', length: 200 },
    stationLat: { type: 'decimal', precision: 10, scale: 7 },
    stationLng: { type: 'decimal', precision: 10, scale: 7 },
    stationCity: { type: 'string', length: 200 },
    stationCountry: { type: 'string', length: 3 },

    // What
    fuelType: {
      type: 'enum',
      enumName: 'ops_fuel_log_fuel_type_enum',
      enum: ['gasoline_91', 'gasoline_95', 'gasoline_98', 'diesel', 'lpg', 'cng', 'electric_kwh', 'hydrogen_kg'],
      default: 'diesel',
    },
    quantity: { type: 'decimal', precision: 12, scale: 4, required: true }, // litres or kWh
    quantityUom: { type: 'string', length: 10, default: 'L' },
    unitPrice: { type: 'decimal', precision: 12, scale: 4 },
    totalAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Odometer + computed economy
    odometerKm: { type: 'decimal', precision: 14, scale: 2 },
    distanceSinceLastFillKm: { type: 'decimal', precision: 12, scale: 2 },   // computed
    consumptionPer100Km: { type: 'decimal', precision: 8, scale: 3 },        // L/100km — computed
    isFullTank: { type: 'boolean', default: true },                          // needed for accurate economy calc

    // Payment trail
    paymentMethod: {
      type: 'enum',
      enumName: 'ops_fuel_log_payment_enum',
      enum: ['cash', 'fuel_card', 'corporate_card', 'invoice', 'driver_reimbursement', 'other'],
      default: 'fuel_card',
    },
    fuelCardNumber: { type: 'string', length: 60 },
    receiptNumber: { type: 'string', length: 100 },
    receiptUrl: { type: 'string', length: 500 },

    // Source / trust
    source: {
      type: 'enum',
      enumName: 'ops_fuel_log_source_enum',
      enum: ['manual', 'mobile_app', 'fuel_card_import', 'pump_telemetry', 'integration'],
      default: 'manual',
    },
    sourceReference: { type: 'string', length: 200 },                        // transaction id from card provider

    // Anomaly flags (set by background validator)
    flaggedReason: { type: 'string', length: 200 },                          // 'exceeds_tank_capacity' | 'distance_negative' | 'duplicate' | ...

    // Approval
    isApproved: { type: 'boolean', default: false },
    approverId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },

    // CO₂ (computed via fuelType emission factor)
    co2Kg: { type: 'decimal', precision: 12, scale: 4 },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['vehicleId', 'fueledAt'] },
    { columns: ['driverId', 'fueledAt'] },
    { columns: ['source'] },
    { columns: ['flaggedReason'] },
    { columns: ['fueledAt'] },
  ]
}
