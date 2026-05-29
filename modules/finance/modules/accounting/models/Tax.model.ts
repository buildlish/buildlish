import { BaseModel, Model } from '@buildlish/core'

/**
 * Tax — a single tax rule. Composable into groups for multi-tax scenarios.
 *
 *   computation:
 *     percent_of_price          — tax = amount × rate
 *     percent_of_price_tax_incl — tax extracted from a tax-inclusive price
 *     fixed                     — tax = fixed amount × qty
 *     formula                   — sandboxed JS
 */
@Model({
  tableName: 'acc_taxes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Tax extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 2 },                              // ISO 3166-1
    countryId: { type: 'uuid', reference: { table: 'countries', field: 'id', onDelete: 'SET NULL' } },


    typeUse: {
      type: 'enum',
      enumName: 'acc_tax_use_enum',
      enum: ['sale', 'purchase', 'none'],
      required: true,
      default: 'sale',
    },

    computation: {
      type: 'enum',
      enumName: 'acc_tax_compute_enum',
      enum: ['percent_of_price', 'percent_of_price_tax_incl', 'fixed', 'formula'],
      required: true,
      default: 'percent_of_price',
    },

    amount: { type: 'decimal', precision: 12, scale: 6, default: '0' },     // percent or fixed
    formula: { type: 'string', length: 500 },

    // Accounting
    taxAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    refundAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },

    // Composition
    includeInBase: { type: 'boolean', default: false },                      // affects following taxes' base
    affectBase: { type: 'boolean', default: false },
    sequence: { type: 'integer', default: 10 },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['typeUse'] },
    { columns: ['countryCode'] },
  ]
}
