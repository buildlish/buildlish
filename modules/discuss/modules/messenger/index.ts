import { logger, Express } from '@buildlish/core'

export { MessengerAdapter } from './services/MessengerAdapter'

/**
 * Messenger submodule — Facebook Messenger as a first-class Discuss
 * channel. Inherits everything from the Meta base; contributes only
 * the adapter registration, channel-kind catalog entry, and webhook
 * mount.
 *
 * Boot:
 *   1. Register MessengerAdapter with Discuss's AdapterRegistry.
 *   2. Upgrade the `messenger` channel kind to offer the Graph
 *      adapter (recommended) alongside the Composio bridge.
 */
export class MessengerModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Messenger submodule...')
      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { MessengerAdapter } = await import('./services/MessengerAdapter.js')
      AdapterRegistry.register(MessengerAdapter)

      ChannelKindRegistry.register({
        code: 'messenger',
        displayName: 'Facebook Messenger',
        icon: 'message-square',
        color: '#0084FF',
        direction: 'external',
        description: 'Messenger DMs on a Facebook Page — direct Graph API with delivery receipts.',
        category: 'social',
        sequence: 78,
        capabilities: { send_text: true, send_media: true, buttons: true },
        docsUrl: 'https://developers.facebook.com/docs/messenger-platform',
        adapters: [
          {
            code: 'messenger_graph',
            label: 'Meta Graph API (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/messenger/webhook/{channelCode}',
            setupFields: [
              { key: 'pageId', label: 'Facebook Page ID', type: 'string', required: true },
              { key: 'pageAccessToken', label: 'Page access token', type: 'secret', required: true },
              { key: 'webhookVerifyToken', label: 'Webhook verify token', type: 'string', required: true, help: 'Any random string — Meta echoes it on the GET handshake.' },
              { key: 'appSecret', label: 'App secret', type: 'secret', required: false, help: 'Verifies X-Hub-Signature-256.' },
            ],
            instructions: [
              'In **Meta App Dashboard → Messenger → Settings**, add your Page and generate a Page access token.',
              'Set the webhook callback URL to the path below and subscribe to `messages`, `messaging_postbacks`, `message_deliveries`.',
            ],
          },
          {
            code: 'composio',
            label: 'Composio bridge',
            webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=messenger',
            setupFields: [
              { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
              { key: 'pageId', label: 'Facebook page ID', type: 'string', required: true },
            ],
          },
        ],
      })
      logger.info('   ↳ MessengerAdapter registered + kind upgraded')
      this.initialized = true
      logger.info('Messenger submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Messenger submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createMetaWebhookRouter } = await import('@buildlish/module-discuss-meta')
      // Webhook stays UNAUTHENTICATED — Meta calls it directly; we
      // verify via hub.verify_token + X-Hub-Signature-256.
      app.use('/api/messenger', createMetaWebhookRouter('messenger_graph'))
      this.apisGenerated = true
      logger.info('Messenger submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Messenger submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Messenger submodule has no seed data')
  }
}
