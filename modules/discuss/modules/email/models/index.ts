import { ModelRegistry } from '@buildlish/core'
import { EmailConnection } from './EmailConnection.model'

export { EmailConnection }

export async function registerEmailModels(): Promise<void> {
  ModelRegistry.register('email_connections', EmailConnection)
}
