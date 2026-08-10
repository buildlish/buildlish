import { ModelRegistry, ViewValidator } from '@buildlish/core'

export { ReductoCredential } from './ReductoCredential.model'
export { ReductoConfig } from './ReductoConfig.model'
export { ReductoParseJob } from './ReductoParseJob.model'

import { ReductoCredential } from './ReductoCredential.model'
import { ReductoConfig } from './ReductoConfig.model'
import { ReductoParseJob } from './ReductoParseJob.model'

export const registerReductoModels = async (): Promise<void> => {
  const models = [ReductoCredential, ReductoConfig, ReductoParseJob]
  for (const m of models) {
    ModelRegistry.register(m.getTableName(), m)
    ViewValidator.validateModelSchema(m.getTableName(), m)
  }
}
