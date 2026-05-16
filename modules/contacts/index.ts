import { logger, Express } from '@buildlish/core'

export * from './models'

export class ContactsModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Contacts module...')
      const { registerContactsModels } = await import('./models/index.js')
      await registerContactsModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('Contacts module initialized')
    } catch (error) {
      logger.error('Failed to initialize Contacts module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating Contacts module APIs...')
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
      logger.info('Contacts module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Contacts module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Contacts module data...')
    logger.info('Contacts module data seeded')
  }
}
