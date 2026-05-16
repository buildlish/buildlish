import { logger, Express } from '@buildlish/core'

export * from './models'

export class CustomizationModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing UI Customization module...')

      const { registerCustomizationModels } = await import('./models/index.js')
      await registerCustomizationModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('UI Customization module initialized')
    } catch (error) {
      logger.error('Failed to initialize Customization module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Customization module APIs...')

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
      logger.info('Customization module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Customization module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Customization module data...')
    // No seed data — manifests are created by users
    logger.info('Customization module data seeded')
  }
}
