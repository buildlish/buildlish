export { EsgFramework } from './EsgFramework.model'
export { EsgIndicator } from './EsgIndicator.model'
export { EsgEntry } from './EsgEntry.model'
export { EsgEmission } from './EsgEmission.model'
export { EsgTarget } from './EsgTarget.model'
export { EsgInitiative } from './EsgInitiative.model'
export { EsgMaterialityTopic } from './EsgMaterialityTopic.model'
export { EsgReport } from './EsgReport.model'

import { EsgFramework } from './EsgFramework.model'
import { EsgIndicator } from './EsgIndicator.model'
import { EsgEntry } from './EsgEntry.model'
import { EsgEmission } from './EsgEmission.model'
import { EsgTarget } from './EsgTarget.model'
import { EsgInitiative } from './EsgInitiative.model'
import { EsgMaterialityTopic } from './EsgMaterialityTopic.model'
import { EsgReport } from './EsgReport.model'

import { ModelRegistry, ViewValidator } from '@buildlish/core'

export const registerEsgModels = async (): Promise<void> => {
  const models = [
    EsgFramework,
    EsgIndicator,
    EsgEntry,
    EsgEmission,
    EsgTarget,
    EsgInitiative,
    EsgMaterialityTopic,
    EsgReport,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}
