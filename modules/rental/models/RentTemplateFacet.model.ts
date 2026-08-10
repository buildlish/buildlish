import { BaseModel, Model } from '@buildlish/core'

/**
 * RentTemplateFacet — rental-only attributes attached 1:1 to an
 * `ops_product_templates` row. The canonical catalog stays in
 * `ops_product_templates` (where `canBeRented` is already a first-class
 * flag); this table only carries the fields that don't fit on a
 * universal product (period rates, deposit, license/insurance gates,
 * late-fee policy, setup/cleanup time, portal slug).
 *
 * One row per rentable template. Variants & physical units are read
 * straight off `ops_product_variants` / `ops_product_instances`.
 */
@Model({ tableName: 'rent_template_facets', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class RentTemplateFacet extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    productTemplateId: { type: 'uuid', required: true, unique: true, reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' } },
    rentalKind: {
      type: 'enum', enumName: 'rent_template_facet_kind_enum',
      enum: ['hourly', 'daily', 'weekly', 'monthly', 'per_event', 'per_use', 'flat_fee'],
      required: true, default: 'daily',
    },
    requiresSerialisedInstance: { type: 'boolean', default: true },
    requiresDriverLicense: { type: 'boolean', default: false },
    requiresInsuranceProof: { type: 'boolean', default: false },
    requiresAgeMin: { type: 'integer' },
    defaultHourlyRate: { type: 'decimal', precision: 18, scale: 4 },
    defaultDailyRate: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    defaultWeeklyRate: { type: 'decimal', precision: 18, scale: 4 },
    defaultMonthlyRate: { type: 'decimal', precision: 18, scale: 4 },
    defaultDepositAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    minRentalDurationMinutes: { type: 'integer' },
    maxRentalDurationMinutes: { type: 'integer' },
    lateFeePerHour: { type: 'decimal', precision: 18, scale: 4 },
    lateFeePerDay: { type: 'decimal', precision: 18, scale: 4 },
    setupTimeMinutes: { type: 'integer', default: 0 },
    cleanupTimeMinutes: { type: 'integer', default: 0 },
    isPublishedToPortal: { type: 'boolean', default: false },
    publicSlug: { type: 'string', length: 200, unique: true },
    publicPageUrl: { type: 'string', length: 1000 },
    averageRating: { type: 'decimal', precision: 3, scale: 2 },
    totalRentalsLast30d: { type: 'integer', default: 0 },
    utilisationPctLast30d: { type: 'decimal', precision: 5, scale: 2 },
    revenueLast30d: { type: 'decimal', precision: 18, scale: 4, default: 0 },
  }
  static indexes = [
    { columns: ['productTemplateId'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['rentalKind', 'isPublishedToPortal'] },
  ]
}
