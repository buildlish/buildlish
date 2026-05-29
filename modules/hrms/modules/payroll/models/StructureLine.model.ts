import { BaseModel, Model } from '@buildlish/core'

/**
 * Structure Line — links a SalaryComponent into a SalaryStructure with
 * a sequence (so deductions can reference earnings already computed)
 * and an optional override (cap, floor, multiplier specific to this
 * structure without forking the component).
 */
@Model({
  tableName: 'hr_structure_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StructureLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    structureId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_salary_structures', field: 'id', onDelete: 'CASCADE' },
    },
    componentId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_salary_components', field: 'id', onDelete: 'RESTRICT' },
    },

    sequence: { type: 'integer', default: 10, required: true },

    // Per-line overrides (optional)
    amountOverride: { type: 'decimal', precision: 18, scale: 4 },
    rateOverride: { type: 'decimal', precision: 8, scale: 5 },
    minAmount: { type: 'decimal', precision: 18, scale: 4 },
    maxAmount: { type: 'decimal', precision: 18, scale: 4 },

    condition: { type: 'text' },                                            // gate: `employee.seniorityLevel === 'senior'`

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['structureId', 'sequence'] },
    { columns: ['componentId'] },
  ]
}
