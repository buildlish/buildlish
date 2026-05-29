import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { RevenueContract } from './RevenueContract.model'
export { PerformanceObligation } from './PerformanceObligation.model'
export { RevenueAllocation } from './RevenueAllocation.model'
export { RecognitionSchedule } from './RecognitionSchedule.model'
export { RecognitionStep } from './RecognitionStep.model'

import { RevenueContract } from './RevenueContract.model'
import { PerformanceObligation } from './PerformanceObligation.model'
import { RevenueAllocation } from './RevenueAllocation.model'
import { RecognitionSchedule } from './RecognitionSchedule.model'
import { RecognitionStep } from './RecognitionStep.model'

export const registerAccountingRevenueModels = async (): Promise<void> => {
  const models = [RevenueContract, PerformanceObligation, RevenueAllocation, RecognitionSchedule, RecognitionStep]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
