import { BaseModel, Model } from '@buildlish/core'

/**
 * Survey question — one row per question. `driverCode` cross-refs the
 * `hr_engagement_drivers` taxonomy so aggregating responses by driver
 * (leadership / recognition / growth / wellbeing / DEI / culture /
 * comms / autonomy / purpose / wellbeing) is a single join.
 */
@Model({
  tableName: 'hr_survey_questions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SurveyQuestion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    templateId: { type: 'uuid', required: true, reference: { table: 'hr_survey_templates', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 10 },

    questionText: { type: 'text', required: true },
    helpText: { type: 'text' },
    translations: { type: 'jsonb' },

    questionKind: {
      type: 'enum',
      enumName: 'hr_survey_question_kind_enum',
      enum: ['enps_scale_0_10', 'likert_1_5', 'likert_1_7', 'likert_1_10', 'agree_disagree_5pt', 'frequency_5pt', 'multiple_choice_single', 'multiple_choice_multi', 'yes_no', 'rating_star_5', 'rating_star_10', 'text_short', 'text_long', 'date', 'nps_section'],
      required: true,
    },
    isRequired: { type: 'boolean', default: true },
    options: { type: 'jsonb' },

    driverCode: { type: 'string', length: 60 },
    weight: { type: 'decimal', precision: 5, scale: 2, default: '10' },
    isFavourable: { type: 'boolean', default: true },
    reverseScored: { type: 'boolean', default: false },

    isBenchmarkQuestion: { type: 'boolean', default: false },
    isPiiCollecting: { type: 'boolean', default: false },

    showIfRule: { type: 'jsonb' },
    minLength: { type: 'integer' },
    maxLength: { type: 'integer' },
  }

  static indexes = [
    { columns: ['templateId', 'sequence'] },
    { columns: ['driverCode'] },
    { columns: ['questionKind'] },
  ]
}
