import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'languages',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class Language extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ISO 639
    code: { type: 'string', required: true, unique: true, length: 10 },       // Short code (en, ar, fr)
    isoCode: { type: 'string', unique: true, length: 10 },    // Locale code (en_US, ar_SA)
    iso639_1: { type: 'string', length: 2 },                                   // ISO 639-1 two-letter (en, ar)
    iso639_2: { type: 'string', length: 3 },                                   // ISO 639-2 three-letter (eng, ara)
    iso639_3: { type: 'string', length: 3 },                                   // ISO 639-3 three-letter (eng, ara)
    name: { type: 'string', required: true, length: 100 },
    nativeName: { type: 'string', required: true, length: 100 },

    direction: {
      type: 'enum',
      enumName: 'language_direction_enum',
      enum: ['ltr', 'rtl'],
      default: 'ltr'
    },

    status: {
      type: 'enum',
      enumName: 'language_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    isDefault: { type: 'boolean', default: false },

    flag: { type: 'string', length: 10 },
    countryCode: { type: 'string', length: 2 },
    region: { type: 'string', length: 100 },

    dateFormat: { type: 'string', length: 50, default: 'MM/DD/YYYY' },
    timeFormat: { type: 'string', length: 50, default: '12h' },
    numberFormat: { type: 'string', length: 50 },
    decimalSeparator: { type: 'string', length: 1, default: '.' },
    thousandsSeparator: { type: 'string', length: 1, default: ',' },

    fontFamily: { type: 'string', length: 200 },
    translations: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['isoCode'] },
    { columns: ['status'] },
    { columns: ['isDefault'] }
  ]
}