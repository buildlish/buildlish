import { logger, Express } from '@buildlish/core'

// Public API — what other modules consume.
export * from './models/index.js'
export * from './src/types.js'
export {
  registerSearchable,
  unregisterSearchable,
  getSearchable,
  listSearchableModels,
} from './src/registry.js'
export { reindex, unindex, reindexBulk, enqueueReindex, projectRow } from './src/indexer.js'
export { search } from './src/engine.js'

export class SearchModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    logger.info('[search] initializing...')
    const { registerSearchModels } = await import('./models/index.js')
    await registerSearchModels()
    const { BaseModel } = await import('@buildlish/core/model')
    await BaseModel.createAllTables()

    // Install pg extensions + generated tsv column + ivfflat index.
    // Idempotent; safe to run every boot.
    try {
      const { installSchemaExtensions } = await import('./src/schemaInstaller.js')
      const r = await installSchemaExtensions()
      logger.info(`[search] schema extensions installed (tsv=${r.tsv}, vector=${r.vector})`)
    } catch (err: any) {
      logger.warn('[search] schema extension install skipped', { error: err?.message })
    }

    this.initialized = true
    logger.info('[search] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    logger.info('[search] generating APIs...')

    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    const { createSearchRouter } = await import('./routes/search.js')
    app.use('/api/search', createSearchRouter())

    // Register the queue handler so durable reindex jobs flow back
    // through `reindex()`. Best-effort: missing queue module means
    // we fall back to inline reindex inside `enqueueReindex`.
    try {
      const { QueueProcessor } = await import('@buildlish/module-queue')
      QueueProcessor.registerHandler('search_reindex', async (job: any) => {
        const { model, recordId } = job?.payload || {}
        if (!model || !recordId) throw new Error('search_reindex requires payload.{model,recordId}')
        const { reindex } = await import('./src/indexer.js')
        const wrote = await reindex(String(model), String(recordId))
        return { model, recordId, wrote }
      })
      logger.info('[search] registered queue handler: search_reindex')
    } catch (err: any) {
      logger.debug(`[search] queue handler registration skipped: ${err?.message || err}`)
    }

    this.apisGenerated = true
    logger.info('[search] APIs generated (queries at /api/search)')
  }

  static async seed(): Promise<void> {
    // Nothing to seed — search rows are populated by consuming
    // modules through enqueueReindex().
  }
}
