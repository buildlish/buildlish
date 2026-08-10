import { logger, Express } from '@buildlish/core'
import { registerTranslationModels } from './models'

export * from './models'
export { TranslationResolver } from './services/TranslationResolver'

export class TranslationsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Translations submodule...')
    await registerTranslationModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce Translations submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createTranslationsRouter } = await import('./routes/translations.js')
    app.use('/api/commerce', createTranslationsRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default TranslationsModule
