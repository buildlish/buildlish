import { BaseModel, Model } from '@buildlish/core'

/**
 * Competency framework — the org's catalog of competencies (e.g.
 * "Strategic Thinking", "Customer Obsession", "Technical Depth",
 * "Collaboration") with named proficiency levels. Competencies tag
 * roles (`hr_job_positions`), KPIs, and learning courses, so an
 * employee's skill stack can be measured against role expectations.
 */
@Model({
  tableName: 'hr_competency_frameworks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CompetencyFramework extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    frameworkKind: {
      type: 'enum',
      enumName: 'hr_competency_fw_kind_enum',
      enum: ['leadership', 'technical', 'role_specific', 'core_values', 'managerial', 'specialist', 'sales', 'service', 'safety', 'compliance', 'custom'],
      default: 'core_values',
    },
    category: {
      type: 'enum',
      enumName: 'hr_competency_fw_category_enum',
      enum: ['behavioural', 'technical', 'cognitive', 'leadership', 'business_acumen', 'interpersonal', 'self_management', 'customer_focus', 'innovation', 'compliance', 'safety', 'other'],
      default: 'behavioural',
    },

    levelsDefinition: { type: 'jsonb' },
    numberOfLevels: { type: 'integer', default: 5 },

    behaviouralIndicators: { type: 'jsonb' },
    observableBehaviours: { type: 'text' },
    derailers: { type: 'text' },

    weightInAppraisal: { type: 'decimal', precision: 5, scale: 2, default: '10' },
    isCorporate: { type: 'boolean', default: true },
    appliesToAllRoles: { type: 'boolean', default: false },
    appliesToManagersOnly: { type: 'boolean', default: false },
    appliesToGradeIds: { type: 'jsonb' },
    appliesToJobFamilies: { type: 'jsonb' },

    learningResourceIds: { type: 'jsonb' },
    suggestedAssessmentMethods: { type: 'jsonb' },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    version: { type: 'integer', default: 1 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['frameworkKind'] },
    { columns: ['category'] },
  ]
}
