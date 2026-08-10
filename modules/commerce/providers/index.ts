import { logger, Express } from '@buildlish/core'
import { registerProviderModels } from './models'
import { PaymentProviderRegistry } from './registry/PaymentProviderRegistry'
import { ShippingProviderRegistry } from './registry/ShippingProviderRegistry'
import { TaxProviderRegistry } from './registry/TaxProviderRegistry'
import { ManualPayment } from './payment/ManualPayment'
import { StripePayment } from './payment/StripePayment'
import { ManualShipping } from './shipping/ManualShipping'
import { ManualTax } from './tax/ManualTax'

export * from './models'
export { PaymentProviderRegistry } from './registry/PaymentProviderRegistry'
export type { PaymentProvider, PaymentSessionDescriptor } from './registry/PaymentProviderRegistry'
export { ShippingProviderRegistry } from './registry/ShippingProviderRegistry'
export type { ShippingProvider, ShippingRate, ShippingLabel } from './registry/ShippingProviderRegistry'
export { TaxProviderRegistry } from './registry/TaxProviderRegistry'
export type { TaxProvider, TaxLineCalc } from './registry/TaxProviderRegistry'
export { PaymentEngine } from './services/PaymentEngine'

export class ProvidersModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Providers submodule...')
    await registerProviderModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    // Register built-ins. Workspace customers register their own
    // providers from their own module init code following the same
    // pattern; this is just the floor.
    PaymentProviderRegistry.register(ManualPayment)
    PaymentProviderRegistry.register(StripePayment)
    ShippingProviderRegistry.register(ManualShipping)
    TaxProviderRegistry.register(ManualTax)
    logger.info('   ↳ providers registered (payment: manual, stripe · shipping: manual · tax: manual)')

    this.initialized = true
    logger.info('Commerce Providers submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createProvidersRouter } = await import('./routes/providers.js')
    app.use('/api/commerce', createProvidersRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default ProvidersModule
