import { BaseModel, Model } from '@buildlish/core'

/**
 * POSCategory — touch-grid category, distinct from the catalog
 * `product_categories`.
 *
 * Why separate? Because the cashier's screen needs DIFFERENT
 * grouping than the back-office catalog. A cafe might list
 * "Espresso", "Cold Drinks", "Pastries" on the touch grid while
 * the same products live under "Coffee" / "Bakery" /
 * "Beverages" in product_categories for inventory + reporting.
 *
 * `displayLayout` controls grid behaviour: `grid` = standard
 * tiles, `modifier` = group that pops up as a modal (drink
 * sizes, sandwich extras), `quick_keys` = pinned at the top.
 *
 * Soft link to the optional parent — cafes use 1 level (Drinks),
 * restaurants often use 2 (Drinks → Cold → Sodas).
 */
@Model({
  tableName: 'pos_categories',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A touch-grid category — independent from catalog product categories.',
    module: 'pos',
    nameField: 'name',
  },
})
export class POSCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },

    /** Optional parent — nest for multi-level menus. */
    parentId: {
      type: 'uuid',
      reference: { table: 'pos_categories', onDelete: 'CASCADE' },
    },

    displayLayout: {
      type: 'enum',
      enumName: 'pos_category_display_layout',
      enum: ['grid', 'modifier', 'quick_keys'],
      default: 'grid',
    },

    /** Tile colour on the touch screen. */
    color: { type: 'string', length: 16 },
    icon: { type: 'string', length: 50 },
    /** Optional cover image (for cafes / restaurants — see Square). */
    imageUrl: { type: 'url' },

    sequence: { type: 'integer', default: 10 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['displayLayout'] },
    { columns: ['sequence'] },
  ]
}
