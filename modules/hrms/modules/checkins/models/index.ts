import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CheckinTemplate } from './CheckinTemplate.model'
export { OneOnOne } from './OneOnOne.model'
export { OneOnOneNote } from './OneOnOneNote.model'
export { WeeklyCheckin } from './WeeklyCheckin.model'
export { HighFive } from './HighFive.model'
export { DevelopmentGoal } from './DevelopmentGoal.model'
export { CareerConversation } from './CareerConversation.model'

import { CheckinTemplate } from './CheckinTemplate.model'
import { OneOnOne } from './OneOnOne.model'
import { OneOnOneNote } from './OneOnOneNote.model'
import { WeeklyCheckin } from './WeeklyCheckin.model'
import { HighFive } from './HighFive.model'
import { DevelopmentGoal } from './DevelopmentGoal.model'
import { CareerConversation } from './CareerConversation.model'

export const registerCheckinsModels = async (): Promise<void> => {
  const models = [CheckinTemplate, OneOnOne, OneOnOneNote, WeeklyCheckin, HighFive, DevelopmentGoal, CareerConversation]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
