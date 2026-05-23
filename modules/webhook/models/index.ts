import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { WebhookSubscription } from './WebhookSubscription.model'
export { WebhookDelivery } from './WebhookDelivery.model'

import { WebhookSubscription } from './WebhookSubscription.model'
import { WebhookDelivery } from './WebhookDelivery.model'

export const registerWebhookModels = async (): Promise<void> => {
  const models = [WebhookSubscription, WebhookDelivery]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
