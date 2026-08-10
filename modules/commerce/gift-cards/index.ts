import { logger, Express } from '@buildlish/core'
import { registerGiftCardModels } from './models'

export * from './models'
export { GiftCardEngine } from './services/GiftCardEngine'

export class GiftCardsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce GiftCards submodule...')
    await registerGiftCardModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce GiftCards submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createGiftCardsRouter } = await import('./routes/gift-cards.js')
    app.use('/api/commerce', createGiftCardsRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default GiftCardsModule
