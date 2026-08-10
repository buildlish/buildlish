import { ModelRegistry } from '@buildlish/core'
import { TikTokConnection } from './TikTokConnection.model'

export { TikTokConnection }

export async function registerTikTokModels(): Promise<void> {
  ModelRegistry.register('tiktok_connections', TikTokConnection)
}
