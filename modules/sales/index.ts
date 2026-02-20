import { logger, Express } from '@tedred/core'

// Export all models
export * from './models'

// Module initialization
export class SalesModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('💰 Initializing Sales module...')

      const { registerSalesModels } = await import('./models/index.js')
      await registerSalesModels()

      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Sales module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Sales module', error)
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
      logger.info('💰 Generating Sales module APIs...')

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
      logger.info('✅ Sales module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Sales module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('💰 Seeding Sales module data...')
    // App, menus, and views are seeded by ModuleLoader from manifest.json
    logger.info('✅ Sales module data seeded successfully')
  }
}
