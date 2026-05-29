import { BaseModel, Model } from '@buildlish/core'

/**
 * Retention driver — org-level analysis of WHY people stay (or leave).
 * Aggregates inputs from stay interviews, exit interviews,
 * engagement-driver scores, and tenure curves to produce ranked
 * drivers per cohort (whole company / department / role family /
 * tenure bucket / location). One row per (cohort, driver, period).
 *
 * Distinct from `EngagementDriver` (a taxonomy entry) — this is the
 * computed analytic of how strongly each driver predicts retention.
 */
@Model({
  tableName: 'hr_retention_drivers',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class RetentionDriver extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cohortKind: {
      type: 'enum',
      enumName: 'hr_retention_driver_cohort_enum',
      enum: ['company', 'department', 'function', 'job_family', 'job_position', 'pay_grade', 'tenure_bucket', 'location', 'manager', 'gender', 'age_bucket', 'employment_type', 'custom'],
      required: true,
    },
    cohortKey: { type: 'string', length: 200 },
    cohortLabel: { type: 'string', length: 300 },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    driverCategory: {
      type: 'enum',
      enumName: 'hr_retention_driver_category_enum',
      enum: ['compensation', 'career_growth', 'manager', 'culture', 'work_life_balance', 'leadership', 'recognition', 'team', 'mission_purpose', 'autonomy', 'wellbeing', 'inclusion', 'flexibility', 'security', 'role_design', 'tools_resources'],
      required: true,
    },
    driverCode: { type: 'string', length: 60 },
    driverLabel: { type: 'string', length: 200 },

    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    sampleSize: { type: 'integer' },

    stayInterviewMentionCount: { type: 'integer', default: 0 },
    exitInterviewMentionCount: { type: 'integer', default: 0 },
    engagementContributionScore: { type: 'decimal', precision: 5, scale: 2 },

    impactOnRetention: { type: 'decimal', precision: 6, scale: 2 },
    importanceRank: { type: 'integer' },
    sentimentScore: { type: 'decimal', precision: 5, scale: 2 },
    trendDelta: { type: 'decimal', precision: 6, scale: 2 },

    voluntaryTurnoverInCohort: { type: 'decimal', precision: 6, scale: 2 },
    regrettableLossInCohort: { type: 'decimal', precision: 6, scale: 2 },
    firstYearRetentionInCohort: { type: 'decimal', precision: 6, scale: 2 },
    tenureMedianMonths: { type: 'decimal', precision: 8, scale: 2 },

    recommendedInterventions: { type: 'jsonb' },
    sampleQuotes: { type: 'jsonb' },
    correlationToEnpsScore: { type: 'decimal', precision: 5, scale: 4 },

    isLatest: { type: 'boolean', default: true },
    computedAt: { type: 'datetime' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cohortKind', 'cohortKey'] },
    { columns: ['driverCategory'] },
    { columns: ['periodEnd'] },
    { columns: ['isLatest'] },
  ]
}
