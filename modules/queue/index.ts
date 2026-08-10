import { logger, Express } from '@buildlish/core'

export * from './models'

export class QueueModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Queue module...')

      const { registerQueueModels } = await import('./models/index.js')
      await registerQueueModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Queue module initialized')
    } catch (error) {
      logger.error('Failed to initialize Queue module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Queue module APIs...')

      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      // Operator surface mounted at /api/queue: DLQ inspection,
      // requeue, purge, and the programmatic enqueue that honours
      // idempotency + dependsOn. Generic CRUD on /api/v1/queue_jobs
      // handles the rest.
      const { createQueueAdminRouter } = await import('./routes/admin.js')
      app.use('/api/queue', createQueueAdminRouter())

      this.apisGenerated = true
      logger.info('Queue module APIs generated (admin at /api/queue)')
    } catch (error) {
      logger.error('Failed to generate Queue module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Queue module data...')
    logger.info('Queue module data seeded')
  }

  /** Start the queue processor in embedded mode */
  static async startProcessor(gatewayUrl: string, internalSecret?: string): Promise<void> {
    const { QueueProcessor } = await import('./src/QueueProcessor')
    await QueueProcessor.start({ gatewayUrl, internalSecret })
  }
}
