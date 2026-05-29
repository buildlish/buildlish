import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { Recipe } from './Recipe.model'
export { RecipeLine } from './RecipeLine.model'
export { RecipeByproduct } from './RecipeByproduct.model'
export { OperationStep } from './OperationStep.model'
export { Workstation } from './Workstation.model'
export { ProductionRun } from './ProductionRun.model'
export { ProductionRunStep } from './ProductionRunStep.model'
export { ProductionRunConsumption } from './ProductionRunConsumption.model'
export { SubcontractRun } from './SubcontractRun.model'

import { Recipe } from './Recipe.model'
import { RecipeLine } from './RecipeLine.model'
import { RecipeByproduct } from './RecipeByproduct.model'
import { OperationStep } from './OperationStep.model'
import { Workstation } from './Workstation.model'
import { ProductionRun } from './ProductionRun.model'
import { ProductionRunStep } from './ProductionRunStep.model'
import { ProductionRunConsumption } from './ProductionRunConsumption.model'
import { SubcontractRun } from './SubcontractRun.model'

export const registerManufacturingModels = async (): Promise<void> => {
  const models = [
    Workstation,
    Recipe,
    RecipeLine,
    RecipeByproduct,
    OperationStep,
    ProductionRun,
    ProductionRunStep,
    ProductionRunConsumption,
    SubcontractRun,
  ]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
