import { BaseModel, Model } from '@buildlish/core'

/**
 * Unit of Measure — supports unit conversions within a category.
 *
 *   Category "Length":  m (ref=1), km (factor=1000), cm (factor=0.01), in (factor=0.0254)
 *   Category "Weight":  kg (ref=1), g (factor=0.001), lb (factor=0.4536)
 *   Category "Volume":  L (ref=1), mL (factor=0.001), gal (factor=3.7854)
 *
 * Each category has exactly one `isReference=true` UoM. Other UoMs convert
 * by `factor` (multiplier to convert to the reference unit). Sales orders,
 * purchase orders, and stock moves all UoM-convert via this table.
 */
@Model({
  tableName: 'ops_uoms',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Uom extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 30, unique: true },
    symbol: { type: 'string', length: 20 },

    category: {
      type: 'enum',
      enumName: 'ops_uom_category_enum',
      enum: ['unit', 'length', 'area', 'volume', 'weight', 'time', 'temperature', 'data', 'currency'],
      required: true,
      default: 'unit',
    },

    isReference: { type: 'boolean', default: false },     // exactly one per category
    factor: { type: 'decimal', precision: 18, scale: 8, default: '1', required: true },
    rounding: { type: 'decimal', precision: 18, scale: 8, default: '0.01' },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
  ]
}
