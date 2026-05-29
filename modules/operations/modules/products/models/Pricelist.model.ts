import { BaseModel, Model } from '@buildlish/core'

/**
 * Pricelist — currency- and audience-specific pricing.
 *
 *   Pricelists are applied in priority order — the FIRST matching list
 *   wins per line. Standard pattern:
 *
 *     priority 100: B2B Wholesale (matches partner.category=wholesale)
 *     priority 50:  Customer-specific (matches partner.id=X)
 *     priority 10:  Public USD (default for anyone)
 *
 * Items inside a list can target a category, template, or variant, with
 * optional quantity breaks (1+ = $10, 10+ = $9, 100+ = $7) and date validity.
 */
@Model({
  tableName: 'ops_pricelists',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Pricelist extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    currencyCode: { type: 'string', required: true, length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    priority: { type: 'integer', default: 10, required: true },

    // Audience match rules (jsonb domain) — null = applies to all
    partnerDomain: { type: 'jsonb' },                  // e.g. [["category","=","wholesale"]]
    countryDomain: { type: 'jsonb' },                  // restrict by ship-to country

    validFrom: { type: 'datetime' },
    validTo: { type: 'datetime' },

    // Surface in storefront / sales portal
    isPublic: { type: 'boolean', default: false },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['priority'] },
    { columns: ['isActive', 'priority'] },
  ]
}
