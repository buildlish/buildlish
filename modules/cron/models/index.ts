import { ModelRegistry } from '@buildlish/core'

export { CronJob } from './CronJob.model'
export { CronJobLog } from './CronJobLog.model'

import { CronJob } from './CronJob.model'
import { CronJobLog } from './CronJobLog.model'

export const registerCronModels = async (): Promise<void> => {
  const models = [CronJob, CronJobLog]
  for (const model of models) {
    ModelRegistry.register(model.getTableName(), model)
  }
}
