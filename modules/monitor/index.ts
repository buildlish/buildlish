import { logger, Express } from '@buildlish/core'

export * from './models'

export class MonitorModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Monitor module...')

      const { registerMonitorModels } = await import('./models/index.js')
      await registerMonitorModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Monitor module initialized')
    } catch (error) {
      logger.error('Failed to initialize Monitor module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Monitor module APIs...')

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
      logger.info('Monitor module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Monitor module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Monitor module data...')
    logger.info('Monitor module data seeded')
  }
}
