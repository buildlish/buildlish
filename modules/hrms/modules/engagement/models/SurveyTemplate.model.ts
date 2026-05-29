import { BaseModel, Model } from '@buildlish/core'

/**
 * Survey template — reusable definition (eNPS, Gallup Q12-style,
 * MAGIC, manager-effectiveness, pulse, onboarding, exit, custom). The
 * questions live in `hr_survey_questions` so a single template can
 * mix scale, multiple-choice and free-text items.
 */
@Model({
  tableName: 'hr_survey_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SurveyTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    introMessage: { type: 'text' },
    thankYouMessage: { type: 'text' },

    templateKind: {
      type: 'enum',
      enumName: 'hr_survey_template_kind_enum',
      enum: ['enps', 'engagement_pulse', 'engagement_annual', 'gallup_q12_style', 'magic', 'onboarding_check', 'exit', 'stay_interview', 'manager_effectiveness', 'culture', 'wellbeing', 'dei', 'training_feedback', 'custom'],
      default: 'engagement_pulse',
      required: true,
    },
    cadence: {
      type: 'enum',
      enumName: 'hr_survey_template_cadence_enum',
      enum: ['one_off', 'weekly', 'biweekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'event_triggered'],
      default: 'quarterly',
    },

    isAnonymous: { type: 'boolean', default: true },
    requireMinResponseN: { type: 'integer', default: 5 },
    showAggregateToManager: { type: 'boolean', default: true },
    showAggregateToEmployee: { type: 'boolean', default: false },

    estimatedMinutes: { type: 'integer', default: 5 },
    allowSkipQuestions: { type: 'boolean', default: false },
    randomiseQuestions: { type: 'boolean', default: false },
    branchingRule: { type: 'jsonb' },

    scoringFormula: { type: 'text' },
    benchmarkBands: { type: 'jsonb' },

    languages: { type: 'jsonb' },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    version: { type: 'integer', default: 1 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['templateKind'] },
    { columns: ['cadence'] },
  ]
}
