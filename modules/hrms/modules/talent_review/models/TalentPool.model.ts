import { BaseModel, Model } from '@buildlish/core'

/**
 * Talent pool — a named collection of employees identified as high
 * potential, leadership-ready, critical-skill holders, or successors
 * for specific roles. Membership is via `hr_talent_pool_members` so
 * the same employee can be in multiple pools simultaneously.
 */
@Model({
  tableName: 'hr_talent_pools',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TalentPool extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    poolKind: {
      type: 'enum',
      enumName: 'hr_talent_pool_kind_enum',
      enum: ['hipo', 'leadership_ready', 'next_gen_leaders', 'critical_skill', 'specialist_track', 'successor_pool', 'emerging_talent', 'mobility_pool', 'returnees', 'alumni', 'global_talent_pool', 'pipeline_for_role', 'pip_candidates', 'flight_risk', 'custom'],
      required: true,
    },

    sponsorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    programOwnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    eligibilityRule: { type: 'text' },
    targetSize: { type: 'integer' },
    currentSize: { type: 'integer', default: 0 },
    targetGenderMixPercent: { type: 'jsonb' },
    targetGeoMixPercent: { type: 'jsonb' },

    developmentBudget: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    requiredLearningPathId: { type: 'uuid', reference: { table: 'hr_learning_paths', field: 'id', onDelete: 'SET NULL' } },
    coachingProvided: { type: 'boolean', default: false },
    mentoringProvided: { type: 'boolean', default: false },
    rotationsExpected: { type: 'boolean', default: false },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },
    isActive: { type: 'boolean', default: true },
    visibleToManagers: { type: 'boolean', default: true },
    visibleToMembers: { type: 'boolean', default: false },
    sequence: { type: 'integer', default: 10 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['poolKind'] },
    { columns: ['isActive'] },
  ]
}
