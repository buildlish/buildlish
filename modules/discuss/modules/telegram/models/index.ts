import { ModelRegistry } from '@buildlish/core'
import { TelegramConnection } from './TelegramConnection.model'

export { TelegramConnection }

export async function registerTelegramModels(): Promise<void> {
  ModelRegistry.register('telegram_connections', TelegramConnection)
}
