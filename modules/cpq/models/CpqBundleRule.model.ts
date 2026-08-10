import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqBundleRule — declaratively glues additional catalog items onto a
 * configurator's output. Examples: "When configuring a laptop, always
 * add a 24-month accidental damage policy at $79"; "Add Implementation
 * Services line at 12% of subtotal for orders > $50k"; "Free shipping
 * for orders > $200".
 */
@Model({ tableName: 'cpq_bundle_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class CpqBundleRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    configuratorId: { type: 'uuid', reference: { table: 'cpq_configurators', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    ruleKind: {
      type: 'enum', enumName: 'cpq_bundle_rule_kind_enum',
      enum: ['always_add', 'add_if_condition', 'recommend_addon', 'cross_sell', 'upsell', 'free_with_purchase', 'percent_of_subtotal_service', 'tiered_addon', 'volume_discount_kit'],
      required: true, default: 'always_add',
    },
    addedVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    addedTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'SET NULL' } },
    addedDescription: { type: 'string', length: 300 },
    addedQuantityFormula: { type: 'string', length: 500 },
    addedQuantityDefault: { type: 'decimal', precision: 18, scale: 4, default: 1 },
    addedPricingKind: {
      type: 'enum', enumName: 'cpq_bundle_rule_pricing_kind_enum',
      enum: ['list_price', 'flat_amount', 'percent_of_subtotal', 'percent_of_line', 'free', 'cost_only'],
      default: 'list_price',
    },
    addedPriceAmount: { type: 'decimal', precision: 18, scale: 4 },
    addedPricePct: { type: 'decimal', precision: 7, scale: 4 },
    minSubtotalToTrigger: { type: 'decimal', precision: 18, scale: 4 },
    maxSubtotalToTrigger: { type: 'decimal', precision: 18, scale: 4 },
    whenExpression: { type: 'text' },
    isOptional: { type: 'boolean', default: false },
    isPreselectedWhenOptional: { type: 'boolean', default: true },
    isCustomerVisibleOnQuote: { type: 'boolean', default: true },
    priority: { type: 'integer', default: 100 },
    timesTriggered: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['configuratorId', 'isActive', 'priority'] },
    { columns: ['addedVariantId'] },
  ]
}
