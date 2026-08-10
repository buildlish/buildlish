import { logger, Express } from '@buildlish/core'

export * from './models/index.js'
export { CoeditService } from './src/service.js'
export type { CoeditBackend, CoeditOp, CoeditState } from './src/service.js'

export class CoeditingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    const { registerCoeditingModels } = await import('./models/index.js')
    await registerCoeditingModels()
    const { BaseModel } = await import('@buildlish/core/model')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[coediting] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createCoeditingRouter } = await import('./routes/coediting.js')
    app.use('/api/coediting', createCoeditingRouter())

    // WebSocket transport — best-effort like presence; REST still
    // works without it.
    try {
      const { bindCoeditingHandlers } = await import('./src/websocket.js')
      bindCoeditingHandlers()
    } catch (err: any) {
      logger.warn('[coediting] WebSocket bind failed', { error: err?.message })
    }

    this.apisGenerated = true
    logger.info('[coediting] APIs generated (rest at /api/coediting, ws coedit:*)')
  }

  static async seed(): Promise<void> { /* no seed */ }
}
