import { logger, Express } from '@buildlish/core'

export * from './models'
export { startWebhookBridge } from './src/WebhookBridge'

export class WebhookModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('[Webhook] Initializing Webhook module...')

      const { registerWebhookModels } = await import('./models/index.js')
      await registerWebhookModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { startWebhookBridge } = await import('./src/WebhookBridge.js')
      startWebhookBridge()

      this.initialized = true
      logger.info('[Webhook] Webhook module initialized')
    } catch (error) {
      logger.error('[Webhook] Failed to initialize', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('[Webhook] Generating APIs...')

      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      this.apisGenerated = true
      logger.info('[Webhook] APIs generated')
    } catch (error) {
      logger.error('[Webhook] Failed to generate APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('[Webhook] No seed data')
  }
}
