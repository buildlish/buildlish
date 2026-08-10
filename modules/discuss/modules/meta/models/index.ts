import { ModelRegistry } from '@buildlish/core'
import { MetaConnection } from './MetaConnection.model'

export { MetaConnection }

export async function registerMetaModels(): Promise<void> {
  ModelRegistry.register('meta_connections', MetaConnection)
}
