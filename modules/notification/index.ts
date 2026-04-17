import { logger, Express } from '@buildlish/core'

export * from './models'
export { NotificationService } from './services/NotificationService'
export type { CreateNotificationPayload } from './services/NotificationService'

export class NotificationModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('🔔 Initializing Notification module...')
      const { registerNotificationModels } = await import('./models/index.js')
      await registerNotificationModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Notification module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Notification module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('🔔 Generating Notification module APIs...')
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
      logger.info('✅ Notification module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Notification module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('🔔 Seeding Notification module data...')
    // Views are seeded by ModuleLoader from manifest.json
    logger.info('✅ Notification module data seeded successfully')
  }
}
