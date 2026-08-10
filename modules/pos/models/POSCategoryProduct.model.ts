import { BaseModel, Model } from '@buildlish/core'

/**
 * POSCategoryProduct — join row between a POS category and a
 * catalog product.
 *
 * Many-to-many: a `Latte` product can appear under both "Hot
 * Drinks" and a "Holiday Specials" pinned category. Both rows
 * point at the SAME `products` row — no catalog duplication.
 *
 * Per-category position lets baristas pin the daily best-sellers
 * to the top-left of their respective categories without
 * touching the global product sequence.
 */
@Model({
  tableName: 'pos_category_products',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
})
export class POSCategoryProduct extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    categoryId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_categories', onDelete: 'CASCADE' },
    },
    productId: {
      type: 'uuid',
      required: true,
      reference: { table: 'products', onDelete: 'CASCADE' },
    },

    /** Display position inside the category. Smaller = earlier. */
    sequence: { type: 'integer', default: 10 },

    /** Optional per-category override of the touch-tile image. */
    imageUrl: { type: 'url' },

    /** Featured / pinned to top of the category. */
    pinned: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['categoryId', 'productId'], unique: true },
    { columns: ['categoryId', 'sequence'] },
  ]
}
