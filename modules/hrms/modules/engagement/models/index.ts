import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { SurveyTemplate } from './SurveyTemplate.model'
export { SurveyQuestion } from './SurveyQuestion.model'
export { SurveyCampaign } from './SurveyCampaign.model'
export { SurveyResponse } from './SurveyResponse.model'
export { EngagementScore } from './EngagementScore.model'
export { EngagementDriver } from './EngagementDriver.model'
export { Kudos } from './Kudos.model'
export { RecognitionAward } from './RecognitionAward.model'
export { Announcement } from './Announcement.model'

import { SurveyTemplate } from './SurveyTemplate.model'
import { SurveyQuestion } from './SurveyQuestion.model'
import { SurveyCampaign } from './SurveyCampaign.model'
import { SurveyResponse } from './SurveyResponse.model'
import { EngagementScore } from './EngagementScore.model'
import { EngagementDriver } from './EngagementDriver.model'
import { Kudos } from './Kudos.model'
import { RecognitionAward } from './RecognitionAward.model'
import { Announcement } from './Announcement.model'

export const registerEngagementModels = async (): Promise<void> => {
  const models = [SurveyTemplate, SurveyQuestion, SurveyCampaign, SurveyResponse, EngagementScore, EngagementDriver, Kudos, RecognitionAward, Announcement]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
