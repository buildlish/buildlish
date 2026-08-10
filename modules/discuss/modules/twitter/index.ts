import { logger, Express } from '@buildlish/core'

export * from './models'
export { TwitterAdapter } from './services/TwitterAdapter'

/**
 * Twitter/X submodule — DMs (and optionally @mentions) via the
 * Account Activity API. Own credential model + adapter + CRC
 * webhook. Requires a paid X API tier to exercise live.
 */
export class TwitterModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Twitter/X submodule...')
      const { registerTwitterModels } = await import('./models/index.js')
      await registerTwitterModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { TwitterAdapter } = await import('./services/TwitterAdapter.js')
      AdapterRegistry.register(TwitterAdapter)

      ChannelKindRegistry.register({
        code: 'twitter',
        displayName: 'X (Twitter)',
        icon: 'twitter',
        color: '#000000',
        direction: 'external',
        description: 'Direct messages and mentions on X — via the Account Activity API (requires a paid API tier).',
        category: 'social',
        sequence: 73,
        capabilities: { send_text: true, send_media: true },
        docsUrl: 'https://developer.twitter.com/en/docs/twitter-api',
        adapters: [
          {
            code: 'twitter',
            label: 'X API (Account Activity)',
            recommended: true,
            webhookPathTemplate: '/api/twitter/webhook/{channelCode}',
            setupFields: [
              { key: 'profileId', label: 'Profile (user) ID', type: 'string', required: true },
              { key: 'apiKey', label: 'API key', type: 'string', required: true },
              { key: 'apiSecret', label: 'API secret', type: 'secret', required: true },
              { key: 'accessToken', label: 'Access token', type: 'secret', required: true },
              { key: 'accessTokenSecret', label: 'Access token secret', type: 'secret', required: true },
            ],
            instructions: [
              'Create an app in the **X Developer Portal** with the appropriate (paid) access tier.',
              'Register the webhook below and complete the CRC challenge, then subscribe your account.',
            ],
          },
        ],
      })
      logger.info('   ↳ TwitterAdapter registered + kind registered')
      this.initialized = true
      logger.info('Twitter/X submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Twitter/X submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createTwitterWebhookRouter } = await import('./routes/webhook.js')
      app.use('/api/twitter', createTwitterWebhookRouter())
      this.apisGenerated = true
      logger.info('Twitter/X submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Twitter/X submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Twitter/X submodule has no seed data')
  }
}
