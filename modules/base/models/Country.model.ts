import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'countries',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class Country extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ISO 3166-1
    code: { type: 'string', required: true, unique: true, length: 2 },        // ISO 3166-1 alpha-2 (US, GB)
    code3: { type: 'string', required: true, unique: true, length: 3 },       // ISO 3166-1 alpha-3 (USA, GBR)
    numericCode: { type: 'string', required: true, length: 3 },               // ISO 3166-1 numeric (840, 826)
    name: { type: 'string', required: true, length: 100 },
    officialName: { type: 'string', required: true, length: 200 },
    nativeName: { type: 'string', length: 100 },

    capital: { type: 'string', required: true, length: 100 },
    region: { type: 'string', required: true, length: 100 },
    subregion: { type: 'string', length: 100 },
    continent: {
      type: 'enum',
      enumName: 'country_continent_enum',
      enum: ['africa', 'antarctica', 'asia', 'europe', 'north_america', 'oceania', 'south_america']
    },

    population: { type: 'bigint' },
    area: { type: 'float' },
    gini: { type: 'float' },

    languages: { type: 'array', arrayType: 'string' },
    currencies: { type: 'array', arrayType: 'string' },
    borders: { type: 'array', arrayType: 'string' },

    phoneCode: { type: 'string', required: true, length: 10 },
    postalCodeFormat: { type: 'string', length: 100 },
    postalCodeRegex: { type: 'string', length: 500 },

    tld: { type: 'array', arrayType: 'string' },
    flag: { type: 'text' },
    flagEmoji: { type: 'string', length: 10 },

    timezones: { type: 'array', arrayType: 'string' },
    latlng: { type: 'point' },

    status: {
      type: 'enum',
      enumName: 'country_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    isEU: { type: 'boolean', default: false },
    isUN: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['code3'] },
    { columns: ['name'] },
    { columns: ['region'] },
    { columns: ['continent'] }
  ]
}