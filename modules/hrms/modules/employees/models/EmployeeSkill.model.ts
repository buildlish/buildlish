import { BaseModel, Model } from '@buildlish/core'

/**
 * Employee Skill — typed competency record per employee.
 * Used by recruitment matching, project staffing, and performance reviews.
 */
@Model({
  tableName: 'hr_employee_skills',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeSkill extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' },
    },

    skillName: { type: 'string', required: true, length: 200 },
    skillCategory: { type: 'string', length: 100 },                        // 'language' | 'technical' | 'soft' | 'certification'

    proficiencyLevel: {
      type: 'enum',
      enumName: 'hr_skill_proficiency_enum',
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      default: 'intermediate',
    },
    yearsExperience: { type: 'decimal', precision: 5, scale: 1 },

    // Certification metadata (when skillCategory='certification')
    certificateName: { type: 'string', length: 200 },
    issuingOrg: { type: 'string', length: 200 },
    issuedAt: { type: 'date' },
    expiresAt: { type: 'date' },
    certificateUrl: { type: 'string', length: 500 },

    isVerified: { type: 'boolean', default: false },
    verifiedById: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    verifiedAt: { type: 'datetime' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['employeeId'] },
    { columns: ['skillName'] },
    { columns: ['skillCategory'] },
  ]
}
