import { ModelRegistry, ViewValidator } from '@tedred/core'

export { Notification } from './Notification.model'

import { Notification } from './Notification.model'

export const registerNotificationModels = async (): Promise<void> => {
  const models = [Notification]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
    ViewValidator.validateModelSchema(model.getTableName(), model)
  }
}

registerNotificationModels().catch(console.error)
