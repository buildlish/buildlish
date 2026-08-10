import { BaseModel, Model } from '@buildlish/core'

/**
 * TaxRate — per-region tax rate override.
 *
 * Most merchants ship with `Region.defaultTaxRate` and never need
 * a row here. Add a TaxRate when you need:
 *   • Product-category-specific tax (food zero-rated vs other 15%)
 *   • Customer-group-specific tax (B2B reverse-charge vs B2C)
 *   • Country-within-region differences (UK 20% within EU region)
 *
 * The CartEngine resolves the applicable rate by precedence:
 *   1. Match on (region, customerGroup, productCategory, country) → most specific wins
 *   2. Fall back to Region.defaultTaxRate
 *
 * Stored as a fraction (0.15 = 15%) to avoid the "is it %  or
 * basis points?" footgun.
 */
@Model({
  tableName: 'commerce_tax_rates',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A tax rate override scoped to (region × category × group × country).',
    module: 'commerce.region',
    nameField: 'name',
  },
})
export class TaxRate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 150, required: true },
    code: { type: 'string', length: 60 },

    regionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'commerce_regions', onDelete: 'CASCADE' },
    },

    /** Stored as fraction. 0.15 = 15%. */
    rate: { type: 'decimal', precision: 6, scale: 4, required: true },

    /** Optional scoping — null = matches anything. Specificity
     *  drives precedence. */
    countryCode: { type: 'string', length: 2 },
    stateCode: { type: 'string', length: 10 },
    productCategoryId: { type: 'uuid' },
    customerGroupId: { type: 'uuid' },

    /** Effective date window — pre-emptive rate changes ("UK VAT
     *  going from 20% to 22% on 2027-01-01") are stored ahead of
     *  time and pick up automatically. */
    startsAt: { type: 'datetime' },
    endsAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['regionId'] },
    { columns: ['regionId', 'countryCode'] },
    { columns: ['regionId', 'productCategoryId'] },
    { columns: ['isActive'] },
  ]
}
