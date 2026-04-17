import { ModelRegistry } from '@buildlish/core'

export { NotifyTemplate } from './NotifyTemplate.model'
export { NotifyLog } from './NotifyLog.model'
export { NotifyPreference } from './NotifyPreference.model'

import { NotifyTemplate } from './NotifyTemplate.model'
import { NotifyLog } from './NotifyLog.model'
import { NotifyPreference } from './NotifyPreference.model'

export const registerNotifyModels = async (): Promise<void> => {
  const models = [NotifyTemplate, NotifyLog, NotifyPreference]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}
