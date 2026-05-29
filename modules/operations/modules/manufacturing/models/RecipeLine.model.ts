import { BaseModel, Model } from '@buildlish/core'

/**
 * RecipeLine — one input (component) needed to produce a Recipe's output.
 *
 *   - `qtyPerOutput`: amount needed to produce 1 output unit. The
 *     engine multiplies by ProductionRun.targetQty.
 *   - `consumptionMode` controls how the line is consumed: `pre_pick`
 *     (issue at run start), `back_flush` (consume on output report),
 *     `manual` (operator confirms), `phantom` (explode the component's
 *     own recipe inline — kit behaviour).
 *   - Substitutes: `substituteVariantIds` lists alternate components
 *     the engine can pick if primary is short. Odoo/ERPNext require
 *     manual recipe swap.
 */
@Model({
  tableName: 'ops_recipe_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecipeLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    recipeId: { type: 'uuid', required: true, reference: { table: 'ops_recipes', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    componentVariantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    description: { type: 'string', length: 300 },

    qtyPerOutput: { type: 'decimal', precision: 18, scale: 6, required: true },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    consumptionMode: {
      type: 'enum',
      enumName: 'ops_recipe_consumption_enum',
      enum: ['pre_pick', 'back_flush', 'manual', 'phantom'],
      required: true,
      default: 'pre_pick',
    },

    scrapPct: { type: 'decimal', precision: 5, scale: 2, default: '0.00' },     // line-specific scrap (overrides recipe default)
    substituteVariantIds: { type: 'jsonb' },                                    // [variant ids]
    substituteRule: {
      type: 'enum',
      enumName: 'ops_recipe_substitute_rule_enum',
      enum: ['none', 'cheapest', 'closest_expiry', 'manual'],
      default: 'none',
    },

    // ─── Optional routing assignment ────────────────────────────────
    operationStepId: { type: 'uuid', reference: { table: 'ops_operation_steps', field: 'id', onDelete: 'SET NULL' } },

    // ─── Costing ────────────────────────────────────────────────────
    standardUnitCost: { type: 'decimal', precision: 18, scale: 6 },
    standardLineCost: { type: 'decimal', precision: 24, scale: 6 },             // qtyPerOutput × standardUnitCost

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['recipeId', 'sequence'] },
    { columns: ['componentVariantId'] },
    { columns: ['operationStepId'] },
  ]
}
