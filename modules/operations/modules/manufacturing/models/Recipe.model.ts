import { BaseModel, Model } from '@buildlish/core'

/**
 * Recipe — what we used to call "Bill of Materials".
 *
 * The name "Recipe" generalises BoM beyond discrete manufacturing
 * (food, chemicals, services, kitting), and reads better than the
 * Odoo `mrp.bom` / ERPNext `BOM` for both engineers and accountants.
 *
 * Better than Odoo / ERPNext BoM:
 *   - One header covers BoM + routing — `OperationStep` rows reference
 *     a Recipe directly. Odoo splits BoM and Routing across two tables.
 *   - Co-products + by-products as first-class rows in `ops_recipe_byproducts`
 *     with split-percent so cost allocation isn't a hack.
 *   - `phantomKind` (kit / phantom / set / virtual_bom) — covers
 *     kitting, phantom assemblies, and "make-from-stock-of" virtual
 *     recipes in one enum.
 *   - Yield + scrap inputs (`expectedYieldPct`, `scrapPct`) drive
 *     planned costing without nightly recompute.
 *   - Versioned: every change creates a new Recipe with `parentRecipeId`;
 *     production runs always point at the version active when started.
 */
@Model({
  tableName: 'ops_recipes',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Recipe extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // RCP-XYZ-0001
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ─── What this recipe makes ─────────────────────────────────────
    productTemplateId: { type: 'uuid', required: true, reference: { table: 'ops_product_templates', field: 'id', onDelete: 'RESTRICT' } },
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },               // variant-specific recipe
    outputQty: { type: 'decimal', precision: 18, scale: 4, default: '1', required: true },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },
    uomCode: { type: 'string', length: 20 },

    // ─── Style ──────────────────────────────────────────────────────
    recipeKind: {
      type: 'enum',
      enumName: 'ops_recipe_kind_enum',
      enum: ['manufacturing', 'assembly', 'kit', 'phantom', 'subcontract', 'disassembly', 'service'],
      required: true,
      default: 'manufacturing',
    },

    phantomKind: {
      type: 'enum',
      enumName: 'ops_recipe_phantom_kind_enum',
      enum: ['none', 'kit', 'phantom', 'set', 'virtual_bom'],
      default: 'none',
    },

    // ─── Versioning ─────────────────────────────────────────────────
    version: { type: 'string', length: 30 },                                    // e.g. "1.0", "2024-rev-3"
    parentRecipeId: { type: 'uuid', reference: { table: 'ops_recipes', field: 'id', onDelete: 'SET NULL' } },
    isActive: { type: 'boolean', default: true, required: true },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },

    // ─── Planning ───────────────────────────────────────────────────
    expectedYieldPct: { type: 'decimal', precision: 5, scale: 2, default: '100.00' },
    scrapPct: { type: 'decimal', precision: 5, scale: 2, default: '0.00' },
    standardLeadHours: { type: 'decimal', precision: 9, scale: 2 },
    standardCost: { type: 'decimal', precision: 24, scale: 6 },                 // rolled-up cost cache

    // ─── Defaults ───────────────────────────────────────────────────
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    workstationId: { type: 'uuid', reference: { table: 'ops_workstations', field: 'id', onDelete: 'SET NULL' } },         // primary
    subcontractorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },               // if recipeKind='subcontract'

    // ─── AI hooks ───────────────────────────────────────────────────
    aiPredictedYieldPct: { type: 'decimal', precision: 5, scale: 2 },
    aiNotes: { type: 'text' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productTemplateId', 'isActive'] },
    { columns: ['variantId'] },
    { columns: ['recipeKind'] },
    { columns: ['parentRecipeId'] },
    { columns: ['effectiveFrom', 'effectiveTo'] },
  ]
}
