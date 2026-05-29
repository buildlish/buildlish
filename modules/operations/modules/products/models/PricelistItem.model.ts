import { BaseModel, Model } from '@buildlish/core'

/**
 * Pricelist Item — a single pricing rule.
 *
 * Targeting (most specific wins): variantId > templateId > categoryId > global.
 * Quantity break: applies when ordered qty ≥ `minQty`.
 *
 * Computation modes:
 *   fixed       — price = fixedPrice
 *   discount    — price = base * (1 - discountPercent / 100)
 *   markup      — price = cost * (1 + markupPercent / 100)
 *   formula     — price = eval(formula)  (sandboxed; vars: base, cost, qty)
 */
@Model({
  tableName: 'ops_pricelist_items',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PricelistItem extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    pricelistId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_pricelists', field: 'id', onDelete: 'CASCADE' },
    },

    // Targeting (most-specific-wins)
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'CASCADE' } },
    templateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'CASCADE' } },
    categoryId: { type: 'uuid', reference: { table: 'ops_product_categories', field: 'id', onDelete: 'CASCADE' } },

    // Quantity break
    minQty: { type: 'decimal', precision: 18, scale: 4, default: '1' },

    computeMode: {
      type: 'enum',
      enumName: 'ops_pricelist_compute_enum',
      enum: ['fixed', 'discount', 'markup', 'formula'],
      required: true,
      default: 'fixed',
    },

    fixedPrice: { type: 'decimal', precision: 18, scale: 4 },
    discountPercent: { type: 'decimal', precision: 8, scale: 4 },
    markupPercent: { type: 'decimal', precision: 8, scale: 4 },
    formula: { type: 'string', length: 500 },

    // Date validity (overrides parent pricelist if narrower)
    validFrom: { type: 'datetime' },
    validTo: { type: 'datetime' },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['pricelistId'] },
    { columns: ['variantId'] },
    { columns: ['templateId'] },
    { columns: ['categoryId'] },
    { columns: ['pricelistId', 'sequence'] },
  ]
}
