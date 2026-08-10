import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { WebhookSubscription } from './WebhookSubscription.model'
export { WebhookEventDelivery } from './WebhookDelivery.model'

import { WebhookSubscription } from './WebhookSubscription.model'
import { WebhookEventDelivery } from './WebhookDelivery.model'

export const registerWebhookModels = async (): Promise<void> => {
  const models = [WebhookSubscription, WebhookEventDelivery]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}
