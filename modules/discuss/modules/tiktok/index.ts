import { logger, Express } from '@buildlish/core'

export * from './models'
export { TikTokAdapter } from './services/TikTokAdapter'

/**
 * TikTok submodule — TikTok Business Messaging as a first-class
 * Discuss channel. Standalone (not part of the Meta family): its
 * own OAuth credential model, adapter, and webhook.
 *
 * Boot:
 *   1. Register the tiktok_connections model + table.
 *   2. Register TikTokAdapter with Discuss's AdapterRegistry.
 *   3. Register the `tiktok` channel kind in the wizard catalog.
 */
export class TikTokModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing TikTok submodule...')
      const { registerTikTokModels } = await import('./models/index.js')
      await registerTikTokModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { TikTokAdapter } = await import('./services/TikTokAdapter.js')
      AdapterRegistry.register(TikTokAdapter)

      ChannelKindRegistry.register({
        code: 'tiktok',
        displayName: 'TikTok',
        icon: 'music',
        color: '#000000',
        direction: 'external',
        description: 'Direct messages to your TikTok Business account via the Business Messaging API.',
        category: 'social',
        sequence: 74,
        capabilities: { send_text: true, send_media: true, broadcast: false },
        docsUrl: 'https://business-api.tiktok.com/portal/docs',
        adapters: [
          {
            code: 'tiktok',
            label: 'TikTok Business API (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/tiktok/webhook/{channelCode}',
            setupFields: [
              { key: 'businessId', label: 'TikTok Business ID', type: 'string', required: true },
              { key: 'appId', label: 'App ID', type: 'string', required: true },
              { key: 'appSecret', label: 'App secret', type: 'secret', required: true },
              { key: 'accessToken', label: 'Access token', type: 'secret', required: true },
              { key: 'refreshToken', label: 'Refresh token', type: 'secret', required: false },
              { key: 'webhookSecret', label: 'Webhook secret', type: 'secret', required: false },
            ],
            instructions: [
              'Create an app in the **TikTok for Developers** console with the Business Messaging scope.',
              'Complete OAuth to obtain the access + refresh tokens.',
              'Set the webhook callback URL to the path below.',
            ],
          },
        ],
      })
      logger.info('   ↳ TikTokAdapter registered + kind registered')
      this.initialized = true
      logger.info('TikTok submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize TikTok submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createTikTokWebhookRouter } = await import('./routes/webhook.js')
      app.use('/api/tiktok', createTikTokWebhookRouter())
      this.apisGenerated = true
      logger.info('TikTok submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate TikTok submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('TikTok submodule has no seed data')
  }
}
