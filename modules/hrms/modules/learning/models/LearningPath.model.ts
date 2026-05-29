import { BaseModel, Model } from '@buildlish/core'

/**
 * Learning path — an ordered set of courses that together build toward
 * a role / certification / promotion target. The list of courses lives
 * in the `courses` jsonb as `[{ courseCode, sequence, mandatory }]` so
 * paths can be reordered without juggling a join table for what is
 * typically only a handful of rows per path.
 */
@Model({
  tableName: 'hr_learning_paths',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LearningPath extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    coverImageUrl: { type: 'string', length: 500 },

    pathType: {
      type: 'enum',
      enumName: 'hr_learning_path_type_enum',
      enum: ['role_based', 'compliance', 'leadership', 'technical_track', 'sales_track', 'certification_prep', 'onboarding', 'pip', 'custom'],
      default: 'custom',
    },

    targetJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    targetPayGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    targetCertificationId: { type: 'uuid', reference: { table: 'hr_certifications', field: 'id', onDelete: 'SET NULL' } },

    courses: { type: 'jsonb' },
    totalCourses: { type: 'integer', default: 0 },
    estimatedHours: { type: 'decimal', precision: 6, scale: 2 },

    eligibilityRule: { type: 'text' },
    isActive: { type: 'boolean', default: true },
    publishedAt: { type: 'datetime' },
    tags: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['pathType'] },
    { columns: ['targetJobPositionId'] },
  ]
}
