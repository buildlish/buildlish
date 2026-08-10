import { logger, Express } from '@buildlish/core'

export * from './models'
export { ApiChannelAdapter } from './services/ApiChannelAdapter'

/**
 * API channel submodule — Chatwoot's Channel::Api. A generic
 * programmatic channel any system can push messages into (REST
 * ingestion) and receive outbound callbacks from (webhook). This
 * promotes the old `custom_webhook` pattern to a first-class,
 * identifier-addressable channel.
 */
export class ApiChannelModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing API channel submodule...')
      const { registerApiChannelModels } = await import('./models/index.js')
      await registerApiChannelModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { ApiChannelAdapter } = await import('./services/ApiChannelAdapter.js')
      AdapterRegistry.register(ApiChannelAdapter)

      ChannelKindRegistry.register({
        code: 'api',
        displayName: 'API channel',
        icon: 'code',
        color: '#475569',
        direction: 'external',
        description: 'A programmatic channel — push messages in over REST, receive outbound via webhook. Fits custom apps and any platform without a first-class adapter.',
        category: 'custom',
        sequence: 20,
        capabilities: { send_text: true, send_media: true, buttons: true },
        adapters: [
          {
            code: 'api',
            label: 'API channel (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/channels/{channelCode}/messages',
            setupFields: [
              { key: 'identifier', label: 'Channel identifier', type: 'string', required: true, placeholder: 'my-app' },
              { key: 'outboundWebhookUrl', label: 'Outbound callback URL', type: 'string', required: false, placeholder: 'https://your-app.com/discuss/outbound' },
              { key: 'hmacToken', label: 'HMAC secret', type: 'secret', required: false },
              { key: 'hmacMandatory', label: 'Require signed inbound', type: 'boolean', required: false },
            ],
            instructions: [
              'POST inbound messages to `/api/channels/<identifier>/messages` with `{ externalConversationId, authorExternalId, body }`.',
              'Set an outbound callback URL to receive agent replies; verify the `X-Discuss-Signature` header with your HMAC secret.',
            ],
          },
        ],
      })
      logger.info('   ↳ ApiChannelAdapter registered + kind registered')
      this.initialized = true
      logger.info('API channel submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize API channel submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createApiChannelRouter } = await import('./routes/api.js')
      app.use('/api', createApiChannelRouter())
      this.apisGenerated = true
      logger.info('API channel submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate API channel submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('API channel submodule has no seed data')
  }
}
