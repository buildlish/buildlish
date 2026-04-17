import { logger, Express } from '@buildlish/core'

export * from './models'
export { MailService } from './services/MailService'

export class MailModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('✉️ Initializing Mail module...')
      const { registerMailModels } = await import('./models/index.js')
      await registerMailModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Mail module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Mail module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('✉️ Generating Mail module APIs...')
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
      logger.info('✅ Mail module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Mail module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('✉️ Seeding Mail module data...')
    // App, menus, views, and default channel are seeded by ModuleLoader from manifest.json + data/
    logger.info('✅ Mail module data seeded successfully')
  }
}
