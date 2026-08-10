import { logger, Express } from '@buildlish/core'

export * from './models/index.js'
export * from './src/types.js'
export { QuotaService } from './src/service.js'
export { apiRateLimit, apiQuota } from './src/middleware.js'

export class QuotasModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('[quotas] initializing...')
      const { registerQuotasModels } = await import('./models/index.js')
      await registerQuotasModels()
      const { BaseModel } = await import('@buildlish/core/model')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('[quotas] initialized')
    } catch (err: any) {
      logger.error('[quotas] init failed', err)
      throw err
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('[quotas] generating APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      const { createQuotasRouter } = await import('./routes/admin.js')
      app.use('/api/quotas', createQuotasRouter())

      // Best-effort: register a queue handler for periodic event
      // purge. Tenants on hardened plans rack up millions of rows
      // per month; a 30-day retention sweep keeps the table healthy.
      try {
        const { QueueProcessor } = await import('@buildlish/module-queue')
        QueueProcessor.registerHandler('quotas_purge_events', async (job: any) => {
          const days = Number(job?.payload?.olderThanDays ?? 30)
          const cutoff = new Date(Date.now() - days * 86_400_000)
          const { QuotaService } = await import('./src/service.js')
          const purged = await QuotaService.purgeEvents(cutoff)
          return { purged, olderThanDays: days }
        })
        logger.info('[quotas] registered queue handler: quotas_purge_events')
      } catch (err: any) {
        logger.debug(`[quotas] queue handler registration skipped: ${err?.message || err}`)
      }

      this.apisGenerated = true
      logger.info('[quotas] APIs generated (admin at /api/quotas)')
    } catch (err: any) {
      logger.error('[quotas] generateApis failed', err)
      throw err
    }
  }

  static async seed(): Promise<void> {
    // Default plans are seeded by the generic manifest data loader
    // (see manifest.json `data: ["data/default_plans.ts"]`). Nothing
    // module-specific to do here.
  }
}
