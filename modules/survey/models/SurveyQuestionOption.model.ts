import { BaseModel, Model } from '@buildlish/core'

/**
 * SurveyQuestionOption — choice in a single_choice / multiple_choice /
 * dropdown / matrix question. Carries optional score for evaluated
 * surveys and routing to a specific next page.
 */
@Model({ tableName: 'survey_question_options', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SurveyQuestionOption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    questionId: { type: 'uuid', required: true, reference: { table: 'survey_questions', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true, default: 1 },
    label: { type: 'string', required: true, length: 500 },
    value: { type: 'string', length: 200 },
    iconName: { type: 'string', length: 80 },
    imageUrl: { type: 'string', length: 1000 },
    score: { type: 'decimal', precision: 7, scale: 4 },
    isCorrect: { type: 'boolean', default: false },
    isExclusive: { type: 'boolean', default: false },
    nextPageId: { type: 'uuid', reference: { table: 'survey_pages', field: 'id', onDelete: 'SET NULL' } },
  }
  static indexes = [
    { columns: ['questionId', 'sequence'] },
  ]
}
