import { BaseModel, Model } from '@buildlish/core'

/**
 * PricelistItem — one row defines a price rule for a pricelist:
 *   • Fixed price for a product
 *   • Discount % from the product's list price
 *   • Formula: cost + margin
 *
 * Items are resolved by best-match (most specific first):
 *   product + min quantity → category → all products.
 */
@Model({
  tableName: 'pricelist_items',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PricelistItem extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    pricelistId: { type: 'uuid', required: true,
                   reference: { table: 'pricelists', field: 'id', onDelete: 'CASCADE' } },

    // Match — null in all three = applies to every product
    productId:   { type: 'uuid',
                   reference: { table: 'products', field: 'id', onDelete: 'CASCADE' } },
    categoryId:  { type: 'uuid',
                   reference: { table: 'product_categories', field: 'id', onDelete: 'CASCADE' } },
    minQuantity: { type: 'decimal', precision: 18, scale: 4, default: 1 },

    // Rule
    rule: {
      type: 'enum',
      enumName: 'pricelist_rule_enum',
      enum: ['fixed', 'discount_pct', 'cost_plus_pct'],
      default: 'fixed',
      required: true,
    },
    // Meaning depends on rule:
    //   fixed         → final price
    //   discount_pct  → % discount from list price (e.g. 10 = 10% off)
    //   cost_plus_pct → cost × (1 + value/100)
    value: { type: 'decimal', precision: 18, scale: 4, default: 0 },

    validFrom: { type: 'date' },
    validTo:   { type: 'date' },
    sequence:  { type: 'integer', default: 10 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['pricelistId'] },
    { columns: ['productId'] },
    { columns: ['categoryId'] },
  ]
}
