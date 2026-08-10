import { logger, Express } from '@buildlish/core'

/**
 * Storefront module — mounts the public /store/* router.
 *
 * No data models — pure HTTP surface that composes cart + product
 * + promotion services. Storefront state lives in cookies + the
 * cart row.
 */
export class StorefrontModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce Storefront submodule...')
    this.initialized = true
    logger.info('Commerce Storefront submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    logger.info('Mounting /store/* routes...')

    const { createStorefrontProductsRouter } = await import('./routes/products.js')
    const { createStorefrontCartRouter } = await import('./routes/cart.js')
    app.use('/store', createStorefrontProductsRouter())
    app.use('/store', createStorefrontCartRouter())

    this.apisGenerated = true
    logger.info('Commerce Storefront APIs mounted at /store')
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default StorefrontModule
