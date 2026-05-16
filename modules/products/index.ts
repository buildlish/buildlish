import { logger, Express } from '@buildlish/core'

export * from './models'

export class ProductsModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Products module...')
      const { registerProductsModels } = await import('./models/index.js')
      await registerProductsModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('Products module initialized')
    } catch (error) {
      logger.error('Failed to initialize Products module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating Products module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      this.apisGenerated = true
      logger.info('Products module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Products module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Products module data...')
    logger.info('Products module data seeded')
  }
}
