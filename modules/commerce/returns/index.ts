import { logger, Express } from '@buildlish/core'
import { registerReturnModels, ReturnReason } from './models'

export * from './models'
export { ReturnEngine } from './services/ReturnEngine'

export class ReturnsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Returns submodule...')
    await registerReturnModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    // Seed reasons idempotently.
    try {
      const { RETURN_REASONS_SEED } = await import('./data/reasons.js')
      let inserted = 0
      for (const r of RETURN_REASONS_SEED) {
        const existing: any[] = await (ReturnReason as any).findAll({
          where: { code: r.code }, limit: 1,
        } as any).catch(() => [])
        if (Array.isArray(existing) && existing.length > 0) continue
        await (ReturnReason as any).create(r).catch(() => null)
        inserted++
      }
      if (inserted > 0) logger.info(`   ↳ seeded ${inserted} return reasons`)
    } catch (e: any) {
      logger.warn('   ↳ return-reasons seed skipped: ' + (e?.message || e))
    }

    this.initialized = true
    logger.info('Commerce Returns submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createReturnsRouter } = await import('./routes/returns.js')
    app.use('/api/commerce', createReturnsRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default ReturnsModule
