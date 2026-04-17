import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { MakerModel } from './MakerModel.model'
export { MakerField } from './MakerField.model'
export { MakerCustomization } from './MakerCustomization.model'
export { MakerAutomation } from './MakerAutomation.model'

import { MakerModel } from './MakerModel.model'
import { MakerField } from './MakerField.model'
import { MakerCustomization } from './MakerCustomization.model'
import { MakerAutomation } from './MakerAutomation.model'

export const registerMakerModels = async (): Promise<void> => {
  const models = [
    MakerCustomization,
    MakerModel,
    MakerField,
    MakerAutomation,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
