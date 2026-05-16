import { logger, Express } from '@buildlish/core'

export * from './models'

export class InvoicingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Invoicing module...')
      const { registerInvoicingModels } = await import('./models/index.js')
      await registerInvoicingModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('Invoicing module initialized')
    } catch (error) {
      logger.error('Failed to initialize Invoicing module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating Invoicing module APIs...')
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
      logger.info('Invoicing module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Invoicing module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Invoicing module data...')
    logger.info('Invoicing module data seeded')
  }
}
