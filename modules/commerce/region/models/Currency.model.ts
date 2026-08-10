import { BaseModel, Model } from '@buildlish/core'

/**
 * Currency — ISO 4217 row + display preferences.
 *
 * Seeded with the global set on first boot. Decimal precision and
 * separator/format strings matter for receipts + storefront price
 * formatting; we record them here rather than hard-coding in the
 * UI so a tenant operating in a non-default currency (BHD has 3
 * decimals, JPY has 0) renders correctly.
 *
 * `exchangeRate` is the snapshot price against the workspace's
 * base currency (set on `commerce_settings.baseCurrency`). The
 * FX-snapshot service refreshes this hourly via accounting-fx so
 * we don't pin pricing math to live API calls.
 */
@Model({
  tableName: 'commerce_currencies',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,  // global catalog
  ai: {
    description: 'A currency catalog row — code, decimal precision, FX snapshot.',
    module: 'commerce.region',
    nameField: 'code',
  },
})
export class Currency extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 8, unique: true, required: true },  // 'USD', 'SAR'
    name: { type: 'string', length: 100, required: true },
    symbol: { type: 'string', length: 8 },

    decimalPlaces: { type: 'integer', default: 2 },
    thousandsSeparator: { type: 'string', length: 4, default: ',' },
    decimalSeparator: { type: 'string', length: 4, default: '.' },
    /** Display format hint — '%s%v' (symbol then value) vs '%v %s' (RTL). */
    format: { type: 'string', length: 20, default: '%s%v' },

    /** Snapshot against workspace base currency. 1.0 for the base. */
    exchangeRate: { type: 'decimal', precision: 18, scale: 8, default: 1 },
    exchangeRateUpdatedAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
  ]
}
