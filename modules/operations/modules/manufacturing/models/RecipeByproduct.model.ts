import { BaseModel, Model } from '@buildlish/core'

/**
 * RecipeByproduct — secondary outputs of a Recipe other than the primary
 * product. Co-products are split-percent siblings of the main output;
 * by-products are zero/low-value scrap captured for inventory.
 *
 * No equivalent first-class in Odoo's `mrp.bom` (you bolt `mrp.bom.byproduct`
 * on); no equivalent in ERPNext's BOM (you fake it via `Item Variant`).
 *
 * `valueAllocationMode`:
 *   - `split_by_pct`: co-product, share recipe cost by `valuePct`
 *   - `nrv`: net-realisable-value at output time
 *   - `zero_value`: classic by-product, no cost assigned
 *   - `market_rate`: pull from pricelist
 */
@Model({
  tableName: 'ops_recipe_byproducts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecipeByproduct extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    recipeId: { type: 'uuid', required: true, reference: { table: 'ops_recipes', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    qtyPerOutput: { type: 'decimal', precision: 18, scale: 6, required: true },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    productKind: {
      type: 'enum',
      enumName: 'ops_recipe_byproduct_kind_enum',
      enum: ['co_product', 'by_product', 'scrap', 'recycled'],
      required: true,
      default: 'by_product',
    },

    valueAllocationMode: {
      type: 'enum',
      enumName: 'ops_recipe_byproduct_value_mode_enum',
      enum: ['split_by_pct', 'nrv', 'zero_value', 'market_rate', 'standard_cost'],
      required: true,
      default: 'zero_value',
    },
    valuePct: { type: 'decimal', precision: 5, scale: 2 },                      // for split_by_pct
    standardUnitValue: { type: 'decimal', precision: 18, scale: 6 },

    destinationLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['recipeId', 'sequence'] },
    { columns: ['variantId'] },
    { columns: ['productKind'] },
  ]
}
