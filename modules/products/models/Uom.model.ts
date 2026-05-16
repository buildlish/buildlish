import { BaseModel, Model } from '@buildlish/core'

/**
 * Uom — unit of measure (kg, pcs, m, hour, license, etc.).
 * Each UoM belongs to a category (Weight, Length, Time, Unit) and a
 * conversion factor relative to the category's base unit. The factor
 * lets sales/inventory move between compatible units without losing
 * precision (1 kg = 1000 g, 1 hour = 60 min).
 */
@Model({
  tableName: 'uoms',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: false,        // shared across tenants — units are universal
  acl: true,
})
export class Uom extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:    { type: 'string', required: true, length: 60 },
    code:    { type: 'string', unique: true, required: true, length: 20 },
    category:{ type: 'enum',
               enumName: 'uom_category_enum',
               enum: ['unit', 'weight', 'length', 'volume', 'time', 'area'],
               default: 'unit',
               required: true },

    // Conversion to base unit of category. e.g. for weight base=kg:
    //   kg → 1.0   g → 0.001   ton → 1000.0
    factor:    { type: 'decimal', precision: 18, scale: 6, default: 1 },
    isBase:    { type: 'boolean', default: false,
                 help: 'True for exactly one row per category — the reference unit' },
    rounding:  { type: 'decimal', precision: 18, scale: 6, default: 0.01 },

    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['category'] },
  ]
}
