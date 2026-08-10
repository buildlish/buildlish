import { ModelRegistry } from '@buildlish/core'

export { FieldLock } from './FieldLock.model'

import { FieldLock } from './FieldLock.model'

export const registerPresenceModels = async (): Promise<void> => {
  ModelRegistry.register(FieldLock.getTableName(), FieldLock)
}
