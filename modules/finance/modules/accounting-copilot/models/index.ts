import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { AccCopilotAction } from './AccCopilotAction.model'
export { AccCopilotAutoApplyPolicy } from './AccCopilotAutoApplyPolicy.model'
export { AccCopilotAppliedAction } from './AccCopilotAppliedAction.model'
export { AccCopilotReviewQueue } from './AccCopilotReviewQueue.model'

import { AccCopilotAction } from './AccCopilotAction.model'
import { AccCopilotAutoApplyPolicy } from './AccCopilotAutoApplyPolicy.model'
import { AccCopilotAppliedAction } from './AccCopilotAppliedAction.model'
import { AccCopilotReviewQueue } from './AccCopilotReviewQueue.model'

export const registerAccountingCopilotModels = async (): Promise<void> => {
  const models = [AccCopilotAction, AccCopilotAutoApplyPolicy, AccCopilotAppliedAction, AccCopilotReviewQueue]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
