import { BaseModel, Model } from '@buildlish/core'

/**
 * RentPricingRule — overlay pricing on top of a template/variant's base
 * rate (which lives in `rent_template_facets`). Weekend uplift, peak
 * season multiplier, long-rental discount, volume-tier discount,
 * customer-segment rate. Stacked by priority.
 */
@Model({ tableName: 'rent_pricing_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class RentPricingRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' } },
    productCategoryId: { type: 'uuid', reference: { table: 'ops_product_categories', field: 'id', onDelete: 'CASCADE' } },
    ruleKind: {
      type: 'enum', enumName: 'rent_pricing_rule_kind_enum',
      enum: ['base_override', 'time_of_day_uplift', 'day_of_week_uplift', 'weekend_uplift', 'seasonal_multiplier', 'long_rental_discount', 'volume_discount', 'loyalty_tier_discount', 'customer_segment_rate', 'promo_code', 'last_minute_discount', 'early_bird_discount'],
      required: true, default: 'seasonal_multiplier',
    },
    appliesFrom: { type: 'date' },
    appliesTo: { type: 'date' },
    daysOfWeekJson: { type: 'jsonb' },
    timeOfDayFrom: { type: 'string', length: 8 },
    timeOfDayTo: { type: 'string', length: 8 },
    minDurationMinutes: { type: 'integer' },
    maxDurationMinutes: { type: 'integer' },
    minQuantity: { type: 'integer' },
    multiplier: { type: 'decimal', precision: 7, scale: 4 },
    discountPct: { type: 'decimal', precision: 5, scale: 2 },
    flatAdjustmentAmount: { type: 'decimal', precision: 18, scale: 4 },
    overrideDailyRate: { type: 'decimal', precision: 18, scale: 4 },
    overrideHourlyRate: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    customerSegmentName: { type: 'string', length: 200 },
    loyaltyTierId: { type: 'uuid', reference: { table: 'loy_tiers', field: 'id', onDelete: 'SET NULL' } },
    promoCode: { type: 'string', length: 60 },
    priority: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productTemplateId', 'isActive', 'priority'] },
    { columns: ['productVariantId', 'isActive'] },
    { columns: ['productCategoryId', 'isActive'] },
    { columns: ['promoCode'] },
  ]
}
