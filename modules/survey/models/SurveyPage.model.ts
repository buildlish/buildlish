import { BaseModel, Model } from '@buildlish/core'

/**
 * SurveyPage — section/page grouping inside a survey. Drives pagination
 * during the participant flow and is the unit of conditional branching
 * (next-page rules).
 */
@Model({ tableName: 'survey_pages', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SurveyPage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    surveyId: { type: 'uuid', required: true, reference: { table: 'survey_surveys', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true, default: 1 },
    title: { type: 'string', length: 300 },
    description: { type: 'text' },
    showIfRulesJson: { type: 'jsonb' },
    nextPageRulesJson: { type: 'jsonb' },
    isFinal: { type: 'boolean', default: false },
  }
  static indexes = [
    { columns: ['surveyId', 'sequence'] },
  ]
}
