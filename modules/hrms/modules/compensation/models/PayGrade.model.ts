import { BaseModel, Model } from '@buildlish/core'

/**
 * Pay grade — the org's ranked compensation tier (G1, G2, M3, D1…).
 * Maps cleanly to job levels but is kept as its own dimension so a
 * single grade can span multiple job families.
 */
@Model({
  tableName: 'hr_pay_grades',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PayGrade extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    level: { type: 'integer', required: true },
    levelLabel: { type: 'string', length: 100 },

    track: {
      type: 'enum',
      enumName: 'hr_pay_grade_track_enum',
      enum: ['individual_contributor', 'manager', 'executive', 'specialist', 'support', 'mixed'],
      default: 'individual_contributor',
    },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    isActive: { type: 'boolean', default: true },
    isEligibleForBonus: { type: 'boolean', default: true },
    isEligibleForEquity: { type: 'boolean', default: false },
    isEligibleForOvertime: { type: 'boolean', default: false },

    promotionFromGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['level'] },
    { columns: ['track'] },
  ]
}
