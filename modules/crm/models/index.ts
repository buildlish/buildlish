import { ModelRegistry } from '@tedred/core'
import { ViewValidator } from '@tedred/core'

// Import all models
export { CrmStage } from './CrmStage.model'
export { CrmTag } from './CrmTag.model'
export { CrmLead } from './CrmLead.model'
export { CrmLeadTag } from './CrmLeadTag.model'
export { CrmActivity } from './CrmActivity.model'

// Import for registration
import { CrmStage } from './CrmStage.model'
import { CrmTag } from './CrmTag.model'
import { CrmLead } from './CrmLead.model'
import { CrmLeadTag } from './CrmLeadTag.model'
import { CrmActivity } from './CrmActivity.model'

// Register all models with the registry
export const registerCrmModels = async (): Promise<void> => {
  const models = [
    CrmStage,
    CrmTag,
    CrmLead,
    CrmLeadTag,
    CrmActivity,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)

    if ((model as any).views) {
      ViewValidator.validateViews(model.getTableName(), (model as any).views, model)
    }
  }
}

// Auto-register on import
registerCrmModels().catch(console.error)
