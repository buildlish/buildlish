import { ModelRegistry } from '@buildlish/core'

export { ComposioCredential } from './ComposioCredential.model'
export { ComposioToolkit } from './ComposioToolkit.model'
export { ComposioConnection } from './ComposioConnection.model'

import { ComposioCredential } from './ComposioCredential.model'
import { ComposioToolkit } from './ComposioToolkit.model'
import { ComposioConnection } from './ComposioConnection.model'

export const registerComposioModels = async (): Promise<void> => {
  ModelRegistry.register(ComposioCredential.getTableName(), ComposioCredential)
  ModelRegistry.register(ComposioToolkit.getTableName(), ComposioToolkit)
  ModelRegistry.register(ComposioConnection.getTableName(), ComposioConnection)
}
