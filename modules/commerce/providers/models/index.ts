import { ModelRegistry } from '@buildlish/core'
import { PaymentSession } from './PaymentSession.model'
import { ShippingOption } from './ShippingOption.model'
import { ProviderConfig } from './ProviderConfig.model'

export { PaymentSession, ShippingOption, ProviderConfig }

export async function registerProviderModels(): Promise<void> {
  ModelRegistry.register('commerce_provider_configs', ProviderConfig)
  ModelRegistry.register('commerce_payment_sessions', PaymentSession)
  ModelRegistry.register('commerce_shipping_options', ShippingOption)
}
