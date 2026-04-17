import { logger, Express } from '@buildlish/core'

export * from './models'
export { NotifyService } from './src/NotifyService'
export { EmailSender } from './src/EmailSender'
export { SmsSender } from './src/SmsSender'
export { PushSender } from './src/PushSender'
export type { SendOptions, NotifyChannel } from './src/NotifyService'

export class NotifyModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Notify module...')

      const { registerNotifyModels } = await import('./models/index.js')
      await registerNotifyModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Notify module initialized')
    } catch (error) {
      logger.error('Failed to initialize Notify module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Notify module APIs...')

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
      logger.info('Notify module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Notify module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Notify module data...')
    logger.info('Notify module data seeded')
  }
}
