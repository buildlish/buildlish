import { ModelRegistry } from '@buildlish/core'

export { QueueJob } from './QueueJob.model'
export { QueueWorker } from './QueueWorker.model'

import { QueueJob } from './QueueJob.model'
import { QueueWorker } from './QueueWorker.model'

export const registerQueueModels = async (): Promise<void> => {
  const models = [QueueJob, QueueWorker]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}
