import { logger, Express } from '@buildlish/core'

export * from './models'

export class MarketingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Marketing module...')

      const { registerMarketingModels } = await import('./models/index.js')
      await registerMarketingModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // One-time migration — marketing_templates.companyId used to be
      // NOT NULL but is now optional (null = platform-default template
      // shared across companies). `createTable IF NOT EXISTS` doesn't
      // alter columns on existing tables, so drop the constraint here
      // defensively. Safe to run on every boot — the DROP NOT NULL
      // is a no-op once already dropped, and the catch swallows the
      // error on databases where the column never had the constraint.
      try {
        const { db } = await import('@buildlish/core')
        await db.query('ALTER TABLE marketing_templates ALTER COLUMN companyid DROP NOT NULL')
      } catch {
        // Column was already nullable, or table doesn't exist yet.
      }

      this.initialized = true
      logger.info('Marketing module initialized')
    } catch (error) {
      logger.error('Failed to initialize Marketing module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Marketing module APIs...')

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
      logger.info('Marketing module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Marketing module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Marketing module data...')
    logger.info('Marketing module data seeded')
  }
}
