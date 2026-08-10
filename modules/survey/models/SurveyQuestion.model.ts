import { BaseModel, Model } from '@buildlish/core'

/**
 * SurveyQuestion — one prompt inside a page. Covers the full
 * Typeform/SurveyMonkey question vocabulary: NPS, ratings, matrices,
 * file uploads, signatures, ranking, demographics.
 */
@Model({ tableName: 'survey_questions', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SurveyQuestion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    surveyId: { type: 'uuid', required: true, reference: { table: 'survey_surveys', field: 'id', onDelete: 'CASCADE' } },
    pageId: { type: 'uuid', reference: { table: 'survey_pages', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true, default: 1 },
    questionKind: {
      type: 'enum', enumName: 'survey_question_kind_enum',
      enum: [
        'short_text', 'long_text', 'email', 'phone', 'url', 'number', 'decimal', 'currency',
        'date', 'time', 'datetime', 'duration',
        'single_choice', 'multiple_choice', 'dropdown', 'yes_no', 'true_false',
        'rating_stars', 'rating_emoji', 'rating_scale', 'nps', 'csat', 'ces', 'slider',
        'matrix_single', 'matrix_multiple', 'ranking',
        'file_upload', 'image_upload', 'signature', 'drawing',
        'address', 'country', 'language',
        'section_header', 'static_text', 'image_display', 'video_display',
      ],
      required: true, default: 'short_text',
    },
    label: { type: 'string', required: true, length: 1000 },
    helperText: { type: 'text' },
    placeholder: { type: 'string', length: 300 },
    isRequired: { type: 'boolean', default: false },
    isHidden: { type: 'boolean', default: false },
    isPiiSensitive: { type: 'boolean', default: false },
    showIfRulesJson: { type: 'jsonb' },
    minValue: { type: 'decimal', precision: 18, scale: 4 },
    maxValue: { type: 'decimal', precision: 18, scale: 4 },
    minLength: { type: 'integer' },
    maxLength: { type: 'integer' },
    validationRegex: { type: 'string', length: 500 },
    validationMessage: { type: 'string', length: 300 },
    scaleMinLabel: { type: 'string', length: 100 },
    scaleMaxLabel: { type: 'string', length: 100 },
    matrixRowsJson: { type: 'jsonb' },
    matrixColumnsJson: { type: 'jsonb' },
    scoringWeight: { type: 'decimal', precision: 7, scale: 4, default: 1 },
    correctAnswerJson: { type: 'jsonb' },
    randomizeOptions: { type: 'boolean', default: false },
    allowOtherOption: { type: 'boolean', default: false },
    fileMimeTypesAllowed: { type: 'string', length: 500 },
    fileMaxSizeMb: { type: 'integer' },
  }
  static indexes = [
    { columns: ['surveyId', 'sequence'] },
    { columns: ['pageId', 'sequence'] },
  ]
}
