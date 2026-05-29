import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { RevaluationRun } from './RevaluationRun.model'
export { RevaluationLine } from './RevaluationLine.model'

import { RevaluationRun } from './RevaluationRun.model'
import { RevaluationLine } from './RevaluationLine.model'

export const registerAccountingFxModels = async (): Promise<void> => {
  const models = [RevaluationRun, RevaluationLine]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
