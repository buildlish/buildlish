import { logger, Express, ModelRegistry } from '@buildlish/core'

export * from './models/index.js'
export { AuditRetentionService } from './src/service.js'

export class AuditRetentionModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[audit.retention] initializing...')
    const { registerAuditRetentionModels } = await import('./models/index.js')
    await registerAuditRetentionModels()
    const { BaseModel } = await import('@buildlish/core/model')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[audit.retention] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    logger.info('[audit.retention] generating APIs...')

    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    const { createAuditRetentionRouter } = await import('./routes/admin.js')
    app.use('/api/audit-retention', createAuditRetentionRouter())

    // Register the queue handler so the cron schedule (which fires a
    // server_action) and any manual enqueue both flow through the
    // same code path. Wired to two job types so the cron seed can
    // hit either name without breaking on the leg it didn't pick.
    try {
      const { QueueProcessor } = await import('@buildlish/module-queue')
      const handler = async (_job: any) => {
        const { AuditRetentionService } = await import('./src/service.js')
        return AuditRetentionService.sweepAll()
      }
      QueueProcessor.registerHandler('audit_retention_sweep', handler)
      // Companion handler — archives any rows past warmDays whose
      // policy has archive=true. Idempotent + bounded; safe to run
      // after every sweep.
      QueueProcessor.registerHandler('audit_retention_archive', async (job: any) => {
        const { AuditArchiver } = await import('./src/archiver.js')
        return AuditArchiver.runOnce({
          maxRows: Number(job?.payload?.maxRows) || undefined,
          prefix: job?.payload?.prefix,
        })
      })
      // Also expose as a server-action on queue_jobs so the cron
      // schedule's targetAction='enqueue_audit_retention_sweep' has
      // something to call. The action delegates to the same handler.
      const QueueJobs = ModelRegistry.getAllModels().get('queue_jobs')
      if (QueueJobs) {
        (QueueJobs as any).enqueue_audit_retention_sweep = async () => {
          await QueueProcessor.enqueue({
            name: 'Audit retention sweep',
            jobType: 'audit_retention_sweep',
            payload: {},
            queue: 'audit',
            priority: 50,
            timeoutMs: 600_000,
            idempotencyKey: `audit_retention:sweep:${new Date().toISOString().slice(0, 10)}`,
            idempotencyWindowSec: 60 * 60 * 12,   // one sweep per 12h ceiling
            maxAttempts: 1,
            module: 'audit.retention',
          })
          return { ok: true }
        }
      }
      logger.info('[audit.retention] registered queue handler + cron bridge')
    } catch (err: any) {
      logger.debug(`[audit.retention] queue handler skipped: ${err?.message || err}`)
    }

    this.apisGenerated = true
    logger.info('[audit.retention] APIs generated (admin at /api/audit-retention)')
  }

  static async seed(): Promise<void> {
    // Default policies + cron row seeded by the manifest data loader.
  }
}
