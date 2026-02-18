import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'cities',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class City extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    countryCode: { type: 'string', required: true, length: 2, reference: { table: 'countries', field: 'code' } },
    stateCode: { type: 'string', length: 10, reference: { table: 'states', field: 'code' } },
    name: { type: 'string', required: true, length: 100 },
    localName: { type: 'string', length: 100 },

    population: { type: 'bigint' },
    elevation: { type: 'float' },

    timezone: { type: 'string', length: 50 },
    latlng: { type: 'point' },

    postalCodes: { type: 'array', arrayType: 'string' },

    isCapital: { type: 'boolean', default: false },
    isStateCapital: { type: 'boolean', default: false },

    status: {
      type: 'enum',
      enumName: 'city_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['countryCode'] },
    { columns: ['stateCode'] },
    { columns: ['name'] },
    { columns: ['countryCode', 'stateCode', 'name'] }
  ]

  static relations = {
    country: { type: 'belongsTo', model: 'Country', foreignKey: 'countryCode' },
    state: { type: 'belongsTo', model: 'State', foreignKey: 'stateCode' }
  }
}