import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'currencies',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class Currency extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ISO 4217
    code: { type: 'string', required: true, unique: true, length: 3 },       // ISO 4217 alpha (USD, EUR)
    isoNumber: { type: 'string', length: 3 },                                 // ISO 4217 numeric (840, 978)
    name: { type: 'string', required: true, length: 100 },
    symbol: { type: 'string', required: true, length: 10 },
    nativeSymbol: { type: 'string', length: 10 },
    minorUnit: { type: 'string', length: 50 },                                // e.g. "Cent", "Penny"

    decimals: { type: 'integer', default: 2 },
    decimalSeparator: { type: 'string', length: 1, default: '.' },
    thousandsSeparator: { type: 'string', length: 1, default: ',' },
    symbolPosition: {
      type: 'enum',
      enumName: 'currency_symbolposition_enum',
      enum: ['before', 'after'],
      default: 'before'
    },
    negativeFormat: { type: 'string', length: 10, default: '-{amount}' },

    status: {
      type: 'enum',
      enumName: 'currency_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    isDefault: { type: 'boolean', default: false },
    isCrypto: { type: 'boolean', default: false },

    exchangeRate: { type: 'decimal', precision: 10, scale: 6, default: 1 },
    updatedRateAt: { type: 'timestamptz' },

    countries: { type: 'array', arrayType: 'string' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['isoNumber'] },
    { columns: ['status'] },
    { columns: ['isDefault'] }
  ]
}