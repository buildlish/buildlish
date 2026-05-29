import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CashflowSignal } from './CashflowSignal.model'
export { CashflowScenario } from './CashflowScenario.model'
export { CashflowForecast } from './CashflowForecast.model'
export { CashflowProjection } from './CashflowProjection.model'

import { CashflowSignal } from './CashflowSignal.model'
import { CashflowScenario } from './CashflowScenario.model'
import { CashflowForecast } from './CashflowForecast.model'
import { CashflowProjection } from './CashflowProjection.model'

export const registerAccountingCashflowModels = async (): Promise<void> => {
  const models = [CashflowSignal, CashflowScenario, CashflowForecast, CashflowProjection]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
