import { BaseModel, Model } from '@buildlish/core'

/**
 * Pricelist — a named price scheme. A contact (or a sale order) is
 * assigned a pricelist; lookups for a product's price walk the
 * pricelist_items table for matches.
 */
@Model({
  tableName: 'pricelists',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Pricelist extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:        { type: 'string', required: true, length: 120 },
    code:        { type: 'string', unique: true, length: 60 },
    description: { type: 'text' },

    currencyId: { type: 'uuid',
                  reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Optional date window for promotional pricelists
    validFrom: { type: 'date' },
    validTo:   { type: 'date' },

    isDefault: { type: 'boolean', default: false,
                 help: 'Default pricelist applied when no contact-specific one exists' },
    isActive:  { type: 'boolean', default: true },

    sequence: { type: 'integer', default: 10 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }
}
