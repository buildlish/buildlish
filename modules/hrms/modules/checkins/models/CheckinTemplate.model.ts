import { BaseModel, Model } from '@buildlish/core'

/**
 * Check-in template — reusable agenda for 1:1s and weekly check-ins.
 * Carries an ordered list of prompts in jsonb (prompts are small + few
 * per template, so jsonb beats a child table for ergonomics).
 *
 * Distinct from `hr_survey_templates`: this is for synchronous
 * manager-employee conversations, not anonymous broadcast surveys.
 */
@Model({
  tableName: 'hr_checkin_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CheckinTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    templateKind: {
      type: 'enum',
      enumName: 'hr_checkin_template_kind_enum',
      enum: ['one_on_one_weekly', 'one_on_one_biweekly', 'one_on_one_monthly', 'skip_level', 'monthly_growth', 'quarterly_development', 'goal_review', 'wellbeing_check', 'new_hire_30_60_90', 'return_from_leave', 'project_kickoff', 'project_retro', 'career_conversation', 'custom'],
      default: 'one_on_one_weekly',
      required: true,
    },

    cadence: {
      type: 'enum',
      enumName: 'hr_checkin_template_cadence_enum',
      enum: ['weekly', 'biweekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'event_triggered'],
      default: 'weekly',
    },
    estimatedMinutes: { type: 'integer', default: 30 },

    prompts: { type: 'jsonb' },
    employeePrePromptIds: { type: 'jsonb' },
    managerPrePromptIds: { type: 'jsonb' },

    moodScale: {
      type: 'enum',
      enumName: 'hr_checkin_template_mood_scale_enum',
      enum: ['none', 'thumbs_up_down', 'three_point', 'five_point', 'seven_point_emoji', 'ten_point'],
      default: 'five_point',
    },
    captureMoodFromEmployee: { type: 'boolean', default: true },
    captureMoodFromManager: { type: 'boolean', default: false },
    captureWorkload: { type: 'boolean', default: true },
    captureWellbeing: { type: 'boolean', default: true },
    captureWins: { type: 'boolean', default: true },
    captureBlockers: { type: 'boolean', default: true },
    capturePriorities: { type: 'boolean', default: true },
    captureGoalProgress: { type: 'boolean', default: true },
    captureLearnings: { type: 'boolean', default: false },

    eligibleEmploymentTypes: { type: 'jsonb' },
    eligibleDepartmentIds: { type: 'jsonb' },
    eligibleGradeIds: { type: 'jsonb' },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    isDefault: { type: 'boolean', default: false },
    version: { type: 'integer', default: 1 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['templateKind'] },
    { columns: ['cadence'] },
  ]
}
