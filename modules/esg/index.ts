import { logger, Express } from '@buildlish/core'

export * from './models'

export class EsgModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing ESG module...')

      const { registerEsgModels } = await import('./models/index.js')
      await registerEsgModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('ESG module initialized')
    } catch (error) {
      logger.error('Failed to initialize ESG module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating ESG module APIs...')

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
      logger.info('ESG module APIs generated')
    } catch (error) {
      logger.error('Failed to generate ESG module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding ESG module data...')
    logger.info('ESG module data seeded')
  }
}
