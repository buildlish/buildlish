import { logger, Express } from '@buildlish/core'
import { registerCartModels } from './models'

export * from './models'
export { CartEngine } from './services/CartEngine'
export { PriceEngine } from './services/PriceEngine'
export { ReservationManager } from './services/ReservationManager'

export class CartModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Cart submodule...')
    await registerCartModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce Cart submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createCartRouter } = await import('./routes/cart.js')
    app.use('/api/commerce', createCartRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default CartModule
