import { BaseModel, Model } from '@buildlish/core'

/**
 * Course — the catalog entry. Carries delivery mode (self-paced /
 * instructor-led / blended / external), the assessment policy, and
 * crucially the `skillOutcomes` jsonb that lets completion translate
 * into employee-skill upgrades and KPI achievements.
 */
@Model({
  tableName: 'hr_courses',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Course extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    summary: { type: 'string', length: 500 },
    description: { type: 'text' },
    coverImageUrl: { type: 'string', length: 500 },
    trailerVideoUrl: { type: 'string', length: 500 },

    categoryId: { type: 'uuid', reference: { table: 'hr_course_categories', field: 'id', onDelete: 'SET NULL' } },
    instructorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    deliveryMode: {
      type: 'enum',
      enumName: 'hr_course_delivery_mode_enum',
      enum: ['self_paced', 'instructor_led', 'blended', 'webinar', 'workshop', 'external_link', 'video_only', 'reading'],
      default: 'self_paced',
    },
    sourceType: {
      type: 'enum',
      enumName: 'hr_course_source_type_enum',
      enum: ['internal', 'external_vendor', 'coursera', 'udemy', 'linkedin_learning', 'pluralsight', 'youtube', 'custom_url', 'live_session', 'other'],
      default: 'internal',
    },
    externalUrl: { type: 'string', length: 500 },
    externalVendor: { type: 'string', length: 200 },

    difficultyLevel: {
      type: 'enum',
      enumName: 'hr_course_difficulty_enum',
      enum: ['beginner', 'intermediate', 'advanced', 'expert', 'mixed'],
      default: 'intermediate',
    },
    estimatedHours: { type: 'decimal', precision: 6, scale: 2 },
    language: { type: 'string', length: 10, default: 'en_US' },
    availableLanguages: { type: 'jsonb' },

    isMandatory: { type: 'boolean', default: false },
    isComplianceTraining: { type: 'boolean', default: false },
    isPipDefault: { type: 'boolean', default: false },
    isOnboardingDefault: { type: 'boolean', default: false },
    refresherIntervalMonths: { type: 'integer' },

    requiresAssessment: { type: 'boolean', default: false },
    passingScore: { type: 'decimal', precision: 5, scale: 2 },
    maxAttempts: { type: 'integer', default: 3 },
    awardsCertificationId: { type: 'uuid', reference: { table: 'hr_certifications', field: 'id', onDelete: 'SET NULL' } },

    skillOutcomes: { type: 'jsonb' },
    competencyTags: { type: 'jsonb' },
    targetAudience: { type: 'text' },
    eligibleGradeIds: { type: 'jsonb' },
    eligibleDepartmentIds: { type: 'jsonb' },
    eligibilityRule: { type: 'text' },

    costPerSeat: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    budgetGlAccount: { type: 'string', length: 60 },

    enrollmentCount: { type: 'integer', default: 0 },
    completionCount: { type: 'integer', default: 0 },
    avgRating: { type: 'decimal', precision: 5, scale: 2 },
    ratingCount: { type: 'integer', default: 0 },

    publishedAt: { type: 'datetime' },
    retiresAt: { type: 'datetime' },
    isActive: { type: 'boolean', default: true },

    state: {
      type: 'enum',
      enumName: 'hr_course_state_enum',
      enum: ['draft', 'review', 'published', 'archived', 'retired'],
      default: 'draft',
      required: true,
    },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['categoryId'] },
    { columns: ['deliveryMode'] },
    { columns: ['state'] },
    { columns: ['isMandatory'] },
  ]
}
