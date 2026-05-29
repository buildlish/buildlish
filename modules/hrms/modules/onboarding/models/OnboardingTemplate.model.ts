import { BaseModel, Model } from '@buildlish/core'

/**
 * Onboarding template — the reusable journey HR runs for new hires
 * (or exits). Scoped by (role, dept, country, employment type). The
 * actual checklist lives in `hr_onboarding_template_tasks`.
 */
@Model({
  tableName: 'hr_onboarding_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OnboardingTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    journeyType: {
      type: 'enum',
      enumName: 'hr_onb_template_journey_enum',
      enum: ['onboarding', 'offboarding', 'crossboarding', 'reboarding', 'probation_review', 'role_change'],
      default: 'onboarding',
      required: true,
    },

    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    employmentType: {
      type: 'enum',
      enumName: 'hr_onb_template_employment_type_enum',
      enum: ['any', 'full_time', 'part_time', 'contract', 'intern', 'temporary', 'freelance'],
      default: 'any',
    },

    durationDays: { type: 'integer' },
    autoStart: { type: 'boolean', default: true },
    notifyManager: { type: 'boolean', default: true },
    notifyBuddy: { type: 'boolean', default: false },
    introductionUrl: { type: 'string', length: 500 },
    welcomeMessage: { type: 'text' },

    triggerEvent: { type: 'string', length: 100 },
    priorityOrder: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    version: { type: 'integer', default: 1 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['journeyType'] },
    { columns: ['jobPositionId'] },
    { columns: ['departmentId'] },
    { columns: ['countryCode'] },
  ]
}
