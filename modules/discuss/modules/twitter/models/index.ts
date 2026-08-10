import { ModelRegistry } from '@buildlish/core'
import { TwitterConnection } from './TwitterConnection.model'

export { TwitterConnection }

export async function registerTwitterModels(): Promise<void> {
  ModelRegistry.register('twitter_connections', TwitterConnection)
}
