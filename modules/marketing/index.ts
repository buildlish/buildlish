import { logger, Express } from '@buildlish/core'

export * from './models'

export class MarketingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Marketing module...')

      const { registerMarketingModels } = await import('./models/index.js')
      await registerMarketingModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Marketing module initialized')
    } catch (error) {
      logger.error('Failed to initialize Marketing module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Marketing module APIs...')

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
      logger.info('Marketing module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Marketing module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Marketing module data...')
    logger.info('Marketing module data seeded')
  }
}
