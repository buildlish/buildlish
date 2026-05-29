import { BaseModel, Model } from '@buildlish/core'

/**
 * Rate Card — priced shipping bracket for one (carrier × delivery method
 * × zone × weight/dimension band).
 *
 * The rating engine queries RateCards filtered by the shipment's origin
 * + destination zone + carrier + method, then selects the matching
 * weight bracket and applies surcharges. Multiple rate cards can be
 * active simultaneously — `priority` and `validFrom`/`validTo` resolve
 * which one wins.
 */
@Model({
  tableName: 'ops_rate_cards',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RateCard extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // Scope
    carrierId: { type: 'uuid', reference: { table: 'ops_carriers', field: 'id', onDelete: 'CASCADE' } },
    deliveryMethodId: { type: 'uuid', reference: { table: 'ops_delivery_methods', field: 'id', onDelete: 'CASCADE' } },
    originZoneId: { type: 'uuid', reference: { table: 'ops_delivery_zones', field: 'id', onDelete: 'SET NULL' } },
    destinationZoneId: {
      type: 'uuid',
      reference: { table: 'ops_delivery_zones', field: 'id', onDelete: 'CASCADE' },
    },

    // Bracket — at least one of weight/distance/cube applies
    weightMin: { type: 'decimal', precision: 12, scale: 4 },                 // kg
    weightMax: { type: 'decimal', precision: 12, scale: 4 },
    distanceMin: { type: 'decimal', precision: 12, scale: 2 },               // km
    distanceMax: { type: 'decimal', precision: 12, scale: 2 },
    volumeMin: { type: 'decimal', precision: 12, scale: 4 },                 // m³
    volumeMax: { type: 'decimal', precision: 12, scale: 4 },
    dimWeightFactor: { type: 'decimal', precision: 8, scale: 4 },            // dim-weight divisor (e.g. 5000)

    // Pricing
    rateModel: {
      type: 'enum',
      enumName: 'ops_rate_card_rate_model_enum',
      enum: ['flat', 'per_kg', 'per_km', 'per_cube', 'tiered', 'formula'],
      default: 'flat',
    },
    baseAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    perUnitAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    minCharge: { type: 'decimal', precision: 18, scale: 4 },
    maxCharge: { type: 'decimal', precision: 18, scale: 4 },
    formula: { type: 'text' },                                               // sandboxed JS expr when rateModel='formula'

    // Surcharges
    fuelSurchargePercent: { type: 'decimal', precision: 6, scale: 3 },
    remoteAreaSurcharge: { type: 'decimal', precision: 18, scale: 4 },
    codFeePercent: { type: 'decimal', precision: 6, scale: 3 },              // cash-on-delivery fee
    insurancePercent: { type: 'decimal', precision: 6, scale: 3 },

    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Validity & priority
    validFrom: { type: 'date' },
    validTo: { type: 'date' },
    priority: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['carrierId', 'deliveryMethodId'] },
    { columns: ['destinationZoneId'] },
    { columns: ['validFrom', 'validTo'] },
    { columns: ['isActive', 'priority'] },
  ]
}
