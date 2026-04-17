import { logger, Express } from '@buildlish/core'

export * from './models'

export class CronModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Cron module...')

      const { registerCronModels } = await import('./models/index.js')
      await registerCronModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Cron module initialized')
    } catch (error) {
      logger.error('Failed to initialize Cron module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Cron module APIs...')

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
      logger.info('Cron module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Cron module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Cron module data...')
    try {
      const { seedCronDemo } = await import('./data/demo.js')
      await seedCronDemo()
    } catch (err) {
      logger.warn('Cron demo seed skipped (tables may not be ready yet)')
    }
    logger.info('Cron module data seeded')
  }

  /** Start the cron runner (call after seed) */
  static async startRunner(gatewayUrl?: string, internalSecret?: string): Promise<void> {
    try {
      const { CronRunner } = await import('./src/CronRunner.js')
      await CronRunner.start(
        gatewayUrl || process.env.GATEWAY_URL || 'http://localhost:3002',
        internalSecret || process.env.INTERNAL_SECRET
      )
    } catch (err: any) {
      logger.error('Failed to start CronRunner:', err.message)
    }
  }
}
