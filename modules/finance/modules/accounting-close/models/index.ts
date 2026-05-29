import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { CloseTaskTemplate } from './CloseTaskTemplate.model'
export { CloseRun } from './CloseRun.model'
export { CloseTask } from './CloseTask.model'
export { CloseException } from './CloseException.model'

import { CloseTaskTemplate } from './CloseTaskTemplate.model'
import { CloseRun } from './CloseRun.model'
import { CloseTask } from './CloseTask.model'
import { CloseException } from './CloseException.model'

export const registerAccountingCloseModels = async (): Promise<void> => {
  const models = [CloseTaskTemplate, CloseRun, CloseTask, CloseException]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
