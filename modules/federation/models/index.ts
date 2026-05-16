import { ModelRegistry } from '@buildlish/core'

export { SagaTemplate } from './SagaTemplate.model'

import { SagaTemplate } from './SagaTemplate.model'

export const registerFederationModels = async (): Promise<void> => {
  ModelRegistry.register(SagaTemplate.getTableName(), SagaTemplate)
}
