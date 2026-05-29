import { BaseModel, Model } from '@buildlish/core'

/**
 * Delivery Zone — geographic region used to price and route shipments.
 * Zones are referenced by RateCards (zone × weight bracket → price) and
 * by Routes (which zones a route covers).
 *
 * `coverage` is a free-form descriptor (country/state codes, ZIP ranges,
 * polygon GeoJSON), interpreted by the rating engine — keeping it open
 * means a new geo strategy (e.g. drive-time isochrone) is a config
 * change, not a schema change.
 */
@Model({
  tableName: 'ops_delivery_zones',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DeliveryZone extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // Geo descriptor
    coverageType: {
      type: 'enum',
      enumName: 'ops_delivery_zone_coverage_type_enum',
      enum: ['country', 'region', 'state', 'city', 'postal_range', 'polygon', 'radius'],
      default: 'country',
    },
    coverage: { type: 'jsonb' },                                             // shape depends on coverageType

    countryCode: { type: 'string', length: 3 },
    regionCode: { type: 'string', length: 60 },

    // Service capability
    supportsExpress: { type: 'boolean', default: false },
    supportsCod: { type: 'boolean', default: false },                        // cash on delivery
    supportsHazmat: { type: 'boolean', default: false },
    supportsRefrigerated: { type: 'boolean', default: false },

    // SLA
    standardLeadDays: { type: 'integer' },
    expressLeadDays: { type: 'integer' },
    cutoffTime: { type: 'string', length: 5 },                               // '17:00' — same-day cutoff

    // Display
    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode'] },
    { columns: ['isActive'] },
  ]
}
