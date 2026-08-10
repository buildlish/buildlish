import { logger, Express } from '@buildlish/core'

export { FacebookAdapter } from './services/FacebookAdapter'

/**
 * Facebook submodule — Facebook Page feed & comments as a Discuss
 * channel. Inherits the Meta base credentials + Graph client; the
 * adapter overrides the feed-shaped webhook and comment-reply send.
 */
export class FacebookModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Facebook submodule...')
      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { FacebookAdapter } = await import('./services/FacebookAdapter.js')
      AdapterRegistry.register(FacebookAdapter)

      ChannelKindRegistry.register({
        code: 'facebook',
        displayName: 'Facebook Page',
        icon: 'facebook',
        color: '#1877F2',
        direction: 'external',
        description: 'Comments and mentions on your Facebook Page posts — reply publicly or via private message.',
        category: 'social',
        sequence: 76,
        capabilities: { send_text: true, send_media: false, broadcast: false },
        docsUrl: 'https://developers.facebook.com/docs/graph-api/webhooks/reference/page',
        adapters: [
          {
            code: 'facebook_graph',
            label: 'Meta Graph API (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/facebook/webhook/{channelCode}',
            setupFields: [
              { key: 'pageId', label: 'Facebook Page ID', type: 'string', required: true },
              { key: 'pageAccessToken', label: 'Page access token', type: 'secret', required: true },
              { key: 'webhookVerifyToken', label: 'Webhook verify token', type: 'string', required: true },
              { key: 'appSecret', label: 'App secret', type: 'secret', required: false },
            ],
            instructions: [
              'In **Meta App Dashboard → Webhooks → Page**, subscribe to the `feed` field.',
              'Set the callback URL to the path below and grant `pages_manage_engagement` + `pages_read_engagement`.',
            ],
          },
        ],
      })
      logger.info('   ↳ FacebookAdapter registered + kind registered')
      this.initialized = true
      logger.info('Facebook submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Facebook submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createMetaWebhookRouter } = await import('@buildlish/module-discuss-meta')
      app.use('/api/facebook', createMetaWebhookRouter('facebook_graph'))
      this.apisGenerated = true
      logger.info('Facebook submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Facebook submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Facebook submodule has no seed data')
  }
}
