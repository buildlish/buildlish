import { ModelRegistry } from '@buildlish/core'

export { IntegrationFlow } from './IntegrationFlow.model'
export { IntegrationFlowStep } from './IntegrationFlowStep.model'
export { IntegrationFlowRun } from './IntegrationFlowRun.model'
export { CapturedHar } from './CapturedHar.model'

import { IntegrationFlow } from './IntegrationFlow.model'
import { IntegrationFlowStep } from './IntegrationFlowStep.model'
import { IntegrationFlowRun } from './IntegrationFlowRun.model'
import { CapturedHar } from './CapturedHar.model'

/**
 * Register every integrations model with the global ModelRegistry.
 *
 * Names chosen to avoid colliding with `base.Integration` (which is a
 * generic external-provider connector model for Stripe / OAuth2 /
 * webhooks). Our flows are specifically HAR-derived HTTP sequences,
 * hence `IntegrationFlow`.
 */
export const registerIntegrationsModels = async (): Promise<void> => {
  ModelRegistry.register(IntegrationFlow.getTableName(), IntegrationFlow)
  ModelRegistry.register(IntegrationFlowStep.getTableName(), IntegrationFlowStep)
  ModelRegistry.register(IntegrationFlowRun.getTableName(), IntegrationFlowRun)
  ModelRegistry.register(CapturedHar.getTableName(), CapturedHar)
}
