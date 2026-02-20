import { logger, Express } from '@tedred/core'

// Export all models
export * from './models'

// Module initialization
export class CrmModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🤝 Initializing CRM module...')

      const { registerCrmModels } = await import('./models/index.js')
      await registerCrmModels()

      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ CRM module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize CRM module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) {
      return
    }

    if (!this.initialized) {
      await this.initialize()
    }

    try {
      logger.info('🤝 Generating CRM module APIs...')

      const { ApiRouter } = await import('@tedred/core')

      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })

      this.apisGenerated = true
      logger.info('✅ CRM module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate CRM module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('🤝 Seeding CRM module data...')
    // App, menus, views, and stages are seeded by ModuleLoader from manifest.json + data/
    logger.info('✅ CRM module data seeded successfully')
  }
}
