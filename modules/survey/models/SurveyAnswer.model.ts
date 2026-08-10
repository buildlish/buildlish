import { BaseModel, Model } from '@buildlish/core'

/**
 * SurveyAnswer — one respondent's answer to one question. Polymorphic
 * over the question kinds: text/number/date columns are populated as
 * appropriate, and complex answers (matrix, ranking, file) drop into
 * `valueJson`.
 */
@Model({ tableName: 'survey_answers', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SurveyAnswer extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    responseId: { type: 'uuid', required: true, reference: { table: 'survey_responses', field: 'id', onDelete: 'CASCADE' } },
    questionId: { type: 'uuid', required: true, reference: { table: 'survey_questions', field: 'id', onDelete: 'CASCADE' } },
    surveyId: { type: 'uuid', reference: { table: 'survey_surveys', field: 'id', onDelete: 'CASCADE' } },
    valueText: { type: 'text' },
    valueNumber: { type: 'decimal', precision: 18, scale: 4 },
    valueDate: { type: 'date' },
    valueDatetime: { type: 'datetime' },
    valueBoolean: { type: 'boolean' },
    valueOptionIds: { type: 'jsonb' },
    valueJson: { type: 'jsonb' },
    fileUrl: { type: 'string', length: 1000 },
    fileName: { type: 'string', length: 300 },
    fileSizeBytes: { type: 'integer' },
    fileMimeType: { type: 'string', length: 200 },
    score: { type: 'decimal', precision: 7, scale: 4 },
    isCorrect: { type: 'boolean' },
    skipped: { type: 'boolean', default: false },
    answeredAt: { type: 'datetime' },
    timeSpentSeconds: { type: 'integer' },
    sentimentScore: { type: 'decimal', precision: 5, scale: 4 },
  }
  static indexes = [
    { columns: ['responseId', 'questionId'] },
    { columns: ['questionId', 'answeredAt'] },
    { columns: ['surveyId'] },
  ]
}
