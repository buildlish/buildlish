import { ModelRegistry } from '@buildlish/core'
import { TwilioConnection } from './TwilioConnection.model'

export { TwilioConnection }

export async function registerTwilioModels(): Promise<void> {
  ModelRegistry.register('twilio_connections', TwilioConnection)
}
