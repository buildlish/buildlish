import { logger, Express } from '@buildlish/core'

export { InstagramAdapter } from './services/InstagramAdapter'

/**
 * Instagram submodule — Instagram DMs as a first-class Discuss
 * channel. Inherits the Meta base; contributes the adapter, the
 * channel-kind entry, and the webhook mount.
 */
export class InstagramModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Instagram submodule...')
      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { InstagramAdapter } = await import('./services/InstagramAdapter.js')
      AdapterRegistry.register(InstagramAdapter)

      ChannelKindRegistry.register({
        code: 'instagram',
        displayName: 'Instagram DM',
        icon: 'at-sign',
        color: '#E4405F',
        direction: 'external',
        description: 'Direct messages on Instagram Business accounts — direct Graph API.',
        category: 'social',
        sequence: 80,
        capabilities: { send_text: true, send_media: true, broadcast: false },
        docsUrl: 'https://developers.facebook.com/docs/messenger-platform/instagram',
        adapters: [
          {
            code: 'instagram_graph',
            label: 'Meta Graph API (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/instagram/webhook/{channelCode}',
            setupFields: [
              { key: 'pageId', label: 'Linked Facebook Page ID', type: 'string', required: true },
              { key: 'igBusinessId', label: 'Instagram Business Account ID', type: 'string', required: true },
              { key: 'pageAccessToken', label: 'Page access token', type: 'secret', required: true },
              { key: 'webhookVerifyToken', label: 'Webhook verify token', type: 'string', required: true },
              { key: 'appSecret', label: 'App secret', type: 'secret', required: false },
            ],
            instructions: [
              'Connect the Instagram Business account to a Facebook Page.',
              'In **Meta App Dashboard → Instagram → Webhooks**, subscribe to `messages` and set the callback URL below.',
            ],
          },
          {
            code: 'composio',
            label: 'Composio bridge',
            webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=instagram',
            setupFields: [
              { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
              { key: 'pageId', label: 'Facebook page ID linked to Instagram', type: 'string', required: true },
            ],
          },
        ],
      })
      logger.info('   ↳ InstagramAdapter registered + kind upgraded')
      this.initialized = true
      logger.info('Instagram submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Instagram submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createMetaWebhookRouter } = await import('@buildlish/module-discuss-meta')
      app.use('/api/instagram', createMetaWebhookRouter('instagram_graph'))
      this.apisGenerated = true
      logger.info('Instagram submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Instagram submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Instagram submodule has no seed data')
  }
}
