import { BaseModel, Model } from '@buildlish/core'

/**
 * Tax Group — ordered composition of Tax rules applied together
 * (e.g. "GCC VAT 15% + Tourism Tax 5%").
 */
@Model({
  tableName: 'acc_tax_groups',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TaxGroup extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    taxIds: { type: 'jsonb', required: true },              // ordered array of Tax ids
    countryCode: { type: 'string', length: 2 },

    countryId: { type: 'uuid', reference: { table: 'countries', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
  ]
}
