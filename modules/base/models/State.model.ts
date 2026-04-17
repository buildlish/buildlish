import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'states',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class State extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ISO 3166-2
    countryCode: { type: 'string', required: true, length: 2, reference: { table: 'countries', field: 'code' } },
    code: { type: 'string', required: true, length: 10 },                     // State code (CA, TX)
    isoCode: { type: 'string', length: 10 },                                   // ISO 3166-2 full (US-CA, GB-ENG)
    name: { type: 'string', required: true, length: 100 },
    type: { type: 'string', length: 50 },

    capital: { type: 'string', length: 100 },
    largestCity: { type: 'string', length: 100 },

    population: { type: 'bigint' },
    area: { type: 'float' },

    timezone: { type: 'string', length: 50 },
    latlng: { type: 'point' },

    status: {
      type: 'enum',
      enumName: 'state_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['countryCode'] },
    { columns: ['code'] },
    { columns: ['isoCode'] },
    { columns: ['name'] },
    { columns: ['countryCode', 'code'], unique: true }
  ]

  static relations = {
    country: { type: 'belongsTo', model: 'Country', foreignKey: 'countryCode' },
    cities: { type: 'hasMany', model: 'City', foreignKey: 'stateCode' }
  }
}