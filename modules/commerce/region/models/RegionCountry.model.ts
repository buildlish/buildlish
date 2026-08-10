import { BaseModel, Model } from '@buildlish/core'

/**
 * RegionCountry — join between Region and ISO country codes.
 *
 * A region can cover many countries (GCC covers SA/AE/QA/KW/OM/BH).
 * Some merchants run a region per country for cleaner tax + price
 * isolation; others lump regions broadly. Both supported.
 */
@Model({
  tableName: 'commerce_region_countries',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
})
export class RegionCountry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    regionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'commerce_regions', onDelete: 'CASCADE' },
    },

    /** ISO 3166-1 alpha-2 country code (lowercase). */
    countryCode: { type: 'string', length: 2, required: true },
    countryName: { type: 'string', length: 100 },

    /** Optional state / province scope (US states, Saudi provinces). */
    stateCode: { type: 'string', length: 10 },
    stateName: { type: 'string', length: 100 },
  }

  static indexes = [
    { columns: ['regionId'] },
    { columns: ['countryCode'] },
    { columns: ['regionId', 'countryCode', 'stateCode'], unique: true },
  ]
}
