import { ModelRegistry } from '@buildlish/core'
import { ApiChannelConnection } from './ApiChannelConnection.model'

export { ApiChannelConnection }

export async function registerApiChannelModels(): Promise<void> {
  ModelRegistry.register('api_channels', ApiChannelConnection)
}
