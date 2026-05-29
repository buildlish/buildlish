import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ProvisionTemplate } from './ProvisionTemplate.model'
export { Provision } from './Provision.model'
export { ProvisionMovement } from './ProvisionMovement.model'
export { ProvisionRun } from './ProvisionRun.model'

import { ProvisionTemplate } from './ProvisionTemplate.model'
import { Provision } from './Provision.model'
import { ProvisionMovement } from './ProvisionMovement.model'
import { ProvisionRun } from './ProvisionRun.model'

export const registerAccountingProvisionsModels = async (): Promise<void> => {
  const models = [ProvisionTemplate, Provision, ProvisionRun, ProvisionMovement]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
