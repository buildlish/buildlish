import { BaseModel, Model } from '@buildlish/core'

/**
 * Career path — definition of a career ladder. Each path describes a
 * sequence of roles + grade levels, with competency requirements at
 * each step. The actual employee's place on the ladder is computed
 * from their `jobPositionId` and the path's `steps` jsonb.
 *
 * Distinct from `LearningPath`: career path is about ROLES + COMP,
 * learning path is about COURSES.
 */
@Model({
  tableName: 'hr_career_paths',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CareerPath extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    track: {
      type: 'enum',
      enumName: 'hr_career_path_track_enum',
      enum: ['individual_contributor', 'manager', 'executive', 'specialist', 'sales', 'engineering', 'design', 'product', 'operations', 'support', 'finance', 'hr', 'mixed', 'custom'],
      required: true,
    },
    jobFamily: { type: 'string', length: 100 },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    steps: { type: 'jsonb' },
    totalSteps: { type: 'integer' },
    estimatedTotalYears: { type: 'decimal', precision: 5, scale: 1 },

    entryJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    terminalJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    branchesToPathIds: { type: 'jsonb' },
    feedsFromPathIds: { type: 'jsonb' },

    requiredCompetencyCodes: { type: 'jsonb' },
    recommendedCourseCodes: { type: 'jsonb' },
    typicalRotationsExpected: { type: 'integer' },
    typicalProjectsExpected: { type: 'integer' },

    visualisationUrl: { type: 'string', length: 500 },
    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },
    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },
    version: { type: 'integer', default: 1 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['track'] },
    { columns: ['jobFamily'] },
    { columns: ['isActive'] },
  ]
}
