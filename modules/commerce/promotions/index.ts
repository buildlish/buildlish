import { logger, Express } from '@buildlish/core'
import { registerPromotionModels } from './models'

export * from './models'
export { PromotionEngine } from './services/PromotionEngine'

export class PromotionsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Promotions submodule...')
    await registerPromotionModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce Promotions submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createPromotionsRouter } = await import('./routes/promotions.js')
    app.use('/api/commerce', createPromotionsRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default PromotionsModule
