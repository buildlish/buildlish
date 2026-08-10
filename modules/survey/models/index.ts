import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { SurveySurvey } from './SurveySurvey.model'
export { SurveyPage } from './SurveyPage.model'
export { SurveyQuestion } from './SurveyQuestion.model'
export { SurveyQuestionOption } from './SurveyQuestionOption.model'
export { SurveyInvitation } from './SurveyInvitation.model'
export { SurveyResponse } from './SurveyResponse.model'
export { SurveyAnswer } from './SurveyAnswer.model'

import { SurveySurvey } from './SurveySurvey.model'
import { SurveyPage } from './SurveyPage.model'
import { SurveyQuestion } from './SurveyQuestion.model'
import { SurveyQuestionOption } from './SurveyQuestionOption.model'
import { SurveyInvitation } from './SurveyInvitation.model'
import { SurveyResponse } from './SurveyResponse.model'
import { SurveyAnswer } from './SurveyAnswer.model'

export const registerSurveyModels = async (): Promise<void> => {
  const models = [SurveySurvey, SurveyPage, SurveyQuestion, SurveyQuestionOption,
                  SurveyInvitation, SurveyResponse, SurveyAnswer]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
