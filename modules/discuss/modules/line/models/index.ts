import { ModelRegistry } from '@buildlish/core'
import { LineConnection } from './LineConnection.model'

export { LineConnection }

export async function registerLineModels(): Promise<void> {
  ModelRegistry.register('line_connections', LineConnection)
}
