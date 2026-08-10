import { logger, Express } from '@buildlish/core'
import { registerSubscriptionModels } from './models'

export * from './models'
export { SubscriptionEngine } from './services/SubscriptionEngine'

export class SubscriptionsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Subscriptions submodule...')
    await registerSubscriptionModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce Subscriptions submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createSubscriptionsRouter } = await import('./routes/subscriptions.js')
    app.use('/api/commerce', createSubscriptionsRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default SubscriptionsModule
