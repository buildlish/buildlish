import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqPricingTier — volume / commitment / segment pricing matrix that
 * an option (or a whole quote) can pull from. Replaces hand-built
 * pricing spreadsheets. Each row is one cell: at quantity ≥ N (or
 * commitment ≥ M months / segment = enterprise), the price is X.
 */
@Model({ tableName: 'cpq_pricing_tiers', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class CpqPricingTier extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' } },
    productCategoryId: { type: 'uuid', reference: { table: 'ops_product_categories', field: 'id', onDelete: 'CASCADE' } },
    tierKind: {
      type: 'enum', enumName: 'cpq_pricing_tier_kind_enum',
      enum: ['quantity_break', 'commitment_term', 'customer_segment', 'partner_tier', 'region_override', 'date_window', 'currency_override', 'channel_specific', 'composite'],
      required: true, default: 'quantity_break',
    },
    minQuantity: { type: 'decimal', precision: 18, scale: 4 },
    maxQuantity: { type: 'decimal', precision: 18, scale: 4 },
    minCommitmentMonths: { type: 'integer' },
    customerSegmentName: { type: 'string', length: 200 },
    partnerTierName: { type: 'string', length: 200 },
    countryCode: { type: 'string', length: 2 },
    currencyCode: { type: 'string', length: 3 },
    appliesFrom: { type: 'date' },
    appliesTo: { type: 'date' },
    salesChannelCode: { type: 'string', length: 60 },
    pricingKind: {
      type: 'enum', enumName: 'cpq_pricing_tier_pricing_kind_enum',
      enum: ['flat_price', 'discount_pct', 'discount_amount', 'uplift_pct', 'uplift_amount', 'cost_plus_pct', 'list_minus_pct', 'matrix_lookup', 'formula'],
      required: true, default: 'flat_price',
    },
    flatPrice: { type: 'decimal', precision: 18, scale: 4 },
    discountPct: { type: 'decimal', precision: 5, scale: 2 },
    discountAmount: { type: 'decimal', precision: 18, scale: 4 },
    upliftPct: { type: 'decimal', precision: 5, scale: 2 },
    formulaExpression: { type: 'string', length: 1000 },
    matrixCellsJson: { type: 'jsonb' },
    priority: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productTemplateId', 'isActive', 'priority'] },
    { columns: ['productVariantId', 'isActive'] },
    { columns: ['tierKind', 'isActive'] },
  ]
}
