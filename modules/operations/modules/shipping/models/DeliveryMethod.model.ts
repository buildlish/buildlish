import { BaseModel, Model } from '@buildlish/core'

/**
 * Delivery Method — a specific service offered by a carrier.
 *   DHL Express Worldwide / Aramex Domestic Same Day / Internal Truck etc.
 *
 * Pricing modes:
 *   fixed     — flat fee
 *   weight    — base + (per kg × weight)
 *   distance  — base + (per km × distance)
 *   table     — rateTable jsonb: [{country, weightMaxKg, price}, ...]
 *   formula   — sandboxed JS over {weight, volume, distance, value, country}
 */
@Model({
  tableName: 'ops_delivery_methods',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DeliveryMethod extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    carrierId: { type: 'uuid', required: true, reference: { table: 'ops_carriers', field: 'id', onDelete: 'CASCADE' } },
    serviceLevelCode: { type: 'string', length: 60 },                       // matches Carrier.serviceLevels[].code

    pricingMode: {
      type: 'enum',
      enumName: 'ops_delivery_pricing_enum',
      enum: ['fixed', 'weight', 'distance', 'table', 'formula', 'free'],
      required: true,
      default: 'fixed',
    },

    basePrice: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    perKgPrice: { type: 'decimal', precision: 18, scale: 4 },
    perKmPrice: { type: 'decimal', precision: 18, scale: 4 },
    rateTable: { type: 'jsonb' },
    formula: { type: 'string', length: 500 },
    currencyCode: { type: 'string', length: 3 },

    // Eligibility
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    minOrderValue: { type: 'decimal', precision: 18, scale: 4 },
    maxWeight: { type: 'decimal', precision: 12, scale: 4 },
    allowedCountries: { type: 'jsonb' },
    blockedCountries: { type: 'jsonb' },

    estimatedDaysMin: { type: 'integer' },
    estimatedDaysMax: { type: 'integer' },

    // Tax + accounting
    taxIds: { type: 'jsonb' },
    incomeAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['carrierId'] },
    { columns: ['isActive'] },
  ]
}
