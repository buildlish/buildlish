import { logger, Express } from '@buildlish/core'
import { registerRegionModels, Currency } from './models'

export * from './models'

/**
 * Commerce Region submodule. Provides currency catalog + region
 * definitions for the rest of the commerce stack. Seeded with a
 * starter currency set on first boot; regions remain merchant-
 * authored because they're business decisions.
 */
export class RegionModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Commerce Region submodule...')
      await registerRegionModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // Seed currencies idempotently on code.
      try {
        const { CURRENCIES_SEED } = await import('./data/currencies.js')
        let inserted = 0
        for (const c of CURRENCIES_SEED) {
          const existing: any[] = await (Currency as any).findAll({
            where: { code: c.code }, limit: 1,
          } as any).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) continue
          await (Currency as any).create({ ...c, isActive: true, exchangeRate: 1 }).catch(() => null)
          inserted++
        }
        if (inserted > 0) logger.info(`   ↳ seeded ${inserted} currencies`)
      } catch (e: any) {
        logger.warn('   ↳ currency seed skipped: ' + (e?.message || e))
      }

      this.initialized = true
      logger.info('Commerce Region submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Commerce Region submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
  }

  static async seed(): Promise<void> { /* noop — handled in initialize */ }
}

export default RegionModule
