import { logger, Express } from '@buildlish/core'

export * from './models'

export class SocialModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Social module...')

      const { registerSocialModels } = await import('./models/index.js')
      await registerSocialModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Social module initialized')
    } catch (error) {
      logger.error('Failed to initialize Social module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Social module APIs...')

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
      logger.info('Social module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Social module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Social module data...')
    logger.info('Social module data seeded')
  }
}
