import { logger, Express } from '@buildlish/core'

export * from './models'
export * from './src/sdk'
export * from './src/validation'
export * from './src/extraction'
export * from './src/targetMapping'
export * from './src/jobs'
export { documents } from './src/sdk'

export class DocumentsModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[documents] initializing...')
    const { registerDocumentsModels } = await import('./models/index.js')
    await registerDocumentsModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    // Attach scheduled-job entry points to the model classes so the
    // generic action dispatcher can resolve them (path-3 lookup in
    // packages/core/src/api/handlers/action.ts). The cron_jobs seed
    // wires the schedules; this just makes the methods reachable.
    try {
      const { registerDocumentJobs } = await import('./src/jobs.js')
      registerDocumentJobs()
    } catch (err: any) {
      logger.warn('[documents] failed to register scheduled jobs', { error: err?.message })
    }

    this.initialized = true
    logger.info('[documents] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    // Custom routes — generic CRUD can't model: portal token redemption,
    // share-link gating (password/OTP/IP), file upload→Document+Version,
    // extraction trigger, target-proposal approve/reject.
    try {
      const { createPortalRouter } = await import('./routes/portal.js')
      const { createShareRouter } = await import('./routes/share.js')
      const { createDocumentsRouter } = await import('./routes/documents.js')
      app.use('/api/documents', createPortalRouter())
      app.use('/api/documents', createShareRouter())
      app.use('/api/documents', createDocumentsRouter())
      logger.info('[documents] custom routes mounted at /api/documents')
    } catch (err: any) {
      logger.error('[documents] failed to mount custom routes', { error: err?.message })
    }

    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('[documents] seed handled by ModuleLoader via data/')
  }
}
