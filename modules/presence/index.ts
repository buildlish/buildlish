import { logger, Express } from '@buildlish/core'

export * from './models/index.js'
export * from './src/types.js'
export { PresenceService } from './src/service.js'

export class PresenceModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[presence] initializing...')
    const { registerPresenceModels } = await import('./models/index.js')
    await registerPresenceModels()
    const { BaseModel } = await import('@buildlish/core/model')
    await BaseModel.createAllTables()

    // Kick off the in-memory sweeper. Idempotent.
    const { PresenceService } = await import('./src/service.js')
    PresenceService.start()

    this.initialized = true
    logger.info('[presence] initialized')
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

    const { createPresenceRouter } = await import('./routes/presence.js')
    app.use('/api/presence', createPresenceRouter())

    // Bind WebSocket handlers. Soft-fails if the WebSocket server
    // isn't initialized — REST presence still works.
    try {
      const { bindPresenceHandlers } = await import('./src/websocket.js')
      bindPresenceHandlers()
    } catch (err: any) {
      logger.warn('[presence] WebSocket bind failed', { error: err?.message })
    }

    // Best-effort: register a periodic sweep for stale field locks
    // in the DB (the in-memory sweep handles local; this catches
    // cross-pod rows whose owners disconnected without REST cleanup).
    try {
      const { QueueProcessor } = await import('@buildlish/module-queue')
      QueueProcessor.registerHandler('presence_lock_sweep', async () => {
        const { ModelRegistry } = await import('@buildlish/core')
        const FL = ModelRegistry.getAllModels().get('presence_field_locks')
        if (!FL) return { swept: 0 }
        const expired: any[] = await FL.findAll({
          where: {},
          limit: 1000,
        }).catch(() => [])
        const now = Date.now()
        let swept = 0
        for (const row of expired) {
          if (new Date(row.expiresAt).getTime() < now) {
            await FL.delete(row.id).catch(() => {})
            swept++
          }
        }
        return { swept }
      })
      logger.info('[presence] registered queue handler: presence_lock_sweep')
    } catch (err: any) {
      logger.debug(`[presence] queue handler skipped: ${err?.message || err}`)
    }

    this.apisGenerated = true
    logger.info('[presence] APIs generated (rest at /api/presence, ws at /socket.io)')
  }

  static async seed(): Promise<void> {
    // No seed data.
  }
}
