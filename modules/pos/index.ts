import { logger, Express } from '@buildlish/core'
import { registerPosModels, POSPaymentMethod } from './models'

export * from './models'
export { POSEngine } from './services/POSEngine'
export { InventoryAdjuster } from './services/InventoryAdjuster'
export { ReceiptGenerator } from './services/ReceiptGenerator'

/**
 * POS module — touch-screen point of sale.
 *
 * Boot:
 *   1. Register all 10 POS models + create tables
 *   2. Seed default payment methods (cash / card / wallet / voucher / tab) — idempotent
 *   3. Mount /api/pos routes
 *
 * Inheritance pattern: POS doesn't ship its own product table.
 * POSOrderLine.productId references the universal `products`
 * table from modules/products. The catalog endpoint hydrates
 * product rows on demand so the cashier sees the live price.
 */
export class PosModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing POS module...')
      await registerPosModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // Seed default payment methods. Idempotent on code.
      try {
        const { PAYMENT_METHODS_SEED } = await import('./data/payment_methods.js')
        let inserted = 0
        for (const spec of PAYMENT_METHODS_SEED) {
          const existing: any[] = await (POSPaymentMethod as any).findAll({
            where: { code: spec.code }, limit: 1,
          } as any).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) continue
          await (POSPaymentMethod as any).create(spec).catch(() => null)
          inserted++
        }
        if (inserted > 0) {
          logger.info(`   ↳ seeded ${inserted} default payment methods`)
        }
      } catch (e: any) {
        logger.warn('   ↳ payment-method seed skipped: ' + (e?.message || e))
      }

      this.initialized = true
      logger.info('POS module initialized')
    } catch (error) {
      logger.error('Failed to initialize POS module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating POS module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      const { createPosRouter } = await import('./routes/pos.js')
      app.use('/api/pos', createPosRouter())
      this.apisGenerated = true
      logger.info('POS module APIs generated (cashier ops at /api/pos)')
    } catch (error) {
      logger.error('Failed to generate POS module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding POS module data...')
    logger.info('POS module data seeded')
  }
}

export default PosModule
