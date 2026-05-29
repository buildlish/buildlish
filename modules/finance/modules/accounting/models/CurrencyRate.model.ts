import { BaseModel, Model } from '@buildlish/core'

/**
 * Currency exchange rate — daily (or finer) snapshot.
 * The journal-line FX field is stamped from the LATEST rate at or before
 * the entry date.
 */
@Model({
  tableName: 'acc_currencies_rates',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: true,
})
export class CurrencyRate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    baseCurrency: { type: 'string', required: true, length: 3 },             // 'USD'
    quoteCurrency: { type: 'string', required: true, length: 3 },            // 'AED'
    rate: { type: 'decimal', precision: 18, scale: 8, required: true },      // 1 base = rate × quote
    rateDate: { type: 'date', required: true },
    source: { type: 'string', length: 60 },                                  // 'ecb', 'oer', 'manual'
  }

  static indexes = [
    { columns: ['baseCurrency', 'quoteCurrency', 'rateDate'], unique: true },
    { columns: ['rateDate'] },
  ]
}
