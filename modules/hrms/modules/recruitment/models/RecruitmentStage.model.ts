import { BaseModel, Model } from '@buildlish/core'

/**
 * Recruitment Stage — kanban columns for the applicant pipeline.
 * Stages are seeded but customisable per company (some prefer 4 stages,
 * others want 8 with take-home + onsite + bar-raiser).
 */
@Model({
  tableName: 'hr_recruitment_stages',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecruitmentStage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    sequence: { type: 'integer', default: 10 },
    color: { type: 'string', length: 20 },

    // Pipeline semantics
    isInitial: { type: 'boolean', default: false },                        // entry stage for new applicants
    isFinal: { type: 'boolean', default: false },                          // outcome stage (hired/rejected)
    outcome: {
      type: 'enum',
      enumName: 'hr_recruitment_stage_outcome_enum',
      enum: ['none', 'hired', 'rejected', 'withdrawn'],
      default: 'none',
    },

    // Auto-actions when an applicant lands here
    autoSendEmail: { type: 'boolean', default: false },
    emailTemplateCode: { type: 'string', length: 100 },
    requiresFeedback: { type: 'boolean', default: false },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sequence'] },
  ]
}
