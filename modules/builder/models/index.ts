import { ModelRegistry, ViewValidator } from '@buildlish/core'

// Import all models
export { BuilderProvider } from './BuilderProvider.model'
export { BuilderTemplate } from './BuilderTemplate.model'
export { BuilderProject } from './BuilderProject.model'
export { BuilderConversation } from './BuilderConversation.model'
export { BuilderMessage } from './BuilderMessage.model'
export { BuilderArtifact } from './BuilderArtifact.model'
export { BuilderDeployment } from './BuilderDeployment.model'
export { BuilderPlan } from './BuilderPlan.model'

// Import for registration
import { BuilderProvider } from './BuilderProvider.model'
import { BuilderTemplate } from './BuilderTemplate.model'
import { BuilderProject } from './BuilderProject.model'
import { BuilderConversation } from './BuilderConversation.model'
import { BuilderMessage } from './BuilderMessage.model'
import { BuilderArtifact } from './BuilderArtifact.model'
import { BuilderDeployment } from './BuilderDeployment.model'
import { BuilderPlan } from './BuilderPlan.model'

// Register all models with the registry
export const registerBuilderModels = async (): Promise<void> => {
  const models = [
    BuilderProvider,
    BuilderTemplate,
    BuilderProject,
    BuilderConversation,
    BuilderMessage,
    BuilderArtifact,
    BuilderDeployment,
    BuilderPlan,
  ]

  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
