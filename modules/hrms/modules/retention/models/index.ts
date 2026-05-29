import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { RetentionRiskSignal } from './RetentionRiskSignal.model'
export { EmployeeRetentionScore } from './EmployeeRetentionScore.model'
export { RetentionAlert } from './RetentionAlert.model'
export { StayInterview } from './StayInterview.model'
export { RetentionDriver } from './RetentionDriver.model'

import { RetentionRiskSignal } from './RetentionRiskSignal.model'
import { EmployeeRetentionScore } from './EmployeeRetentionScore.model'
import { RetentionAlert } from './RetentionAlert.model'
import { StayInterview } from './StayInterview.model'
import { RetentionDriver } from './RetentionDriver.model'

export const registerRetentionModels = async (): Promise<void> => {
  const models = [RetentionRiskSignal, EmployeeRetentionScore, RetentionAlert, StayInterview, RetentionDriver]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
