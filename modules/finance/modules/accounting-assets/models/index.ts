import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CapitalAsset } from './CapitalAsset.model'
export { DepreciationPlan } from './DepreciationPlan.model'
export { DepreciationStep } from './DepreciationStep.model'
export { AssetEvent } from './AssetEvent.model'

import { CapitalAsset } from './CapitalAsset.model'
import { DepreciationPlan } from './DepreciationPlan.model'
import { DepreciationStep } from './DepreciationStep.model'
import { AssetEvent } from './AssetEvent.model'

export const registerAccountingAssetsModels = async (): Promise<void> => {
  const models = [CapitalAsset, DepreciationPlan, DepreciationStep, AssetEvent]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
