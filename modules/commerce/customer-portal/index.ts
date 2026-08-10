import { logger, Express } from '@buildlish/core'

export class CustomerPortalModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce CustomerPortal submodule...')
    this.initialized = true
    logger.info('Commerce CustomerPortal submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { createCustomerPortalRouter } = await import('./routes/account.js')
    app.use('/store', createCustomerPortalRouter())
    this.apisGenerated = true
    logger.info('Commerce CustomerPortal mounted at /store/account')
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default CustomerPortalModule
