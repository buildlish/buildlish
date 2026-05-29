import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ConsolidationGroup } from './ConsolidationGroup.model'
export { ConsolidationMap } from './ConsolidationMap.model'
export { IntercompanyTransaction } from './IntercompanyTransaction.model'
export { IntercompanyElimination } from './IntercompanyElimination.model'
export { ConsolidationRun } from './ConsolidationRun.model'
export { FxTranslationRate } from './FxTranslationRate.model'

import { ConsolidationGroup } from './ConsolidationGroup.model'
import { ConsolidationMap } from './ConsolidationMap.model'
import { IntercompanyTransaction } from './IntercompanyTransaction.model'
import { IntercompanyElimination } from './IntercompanyElimination.model'
import { ConsolidationRun } from './ConsolidationRun.model'
import { FxTranslationRate } from './FxTranslationRate.model'

export const registerAccountingConsolidationModels = async (): Promise<void> => {
  const models = [ConsolidationGroup, ConsolidationMap, FxTranslationRate, IntercompanyTransaction, ConsolidationRun, IntercompanyElimination]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
