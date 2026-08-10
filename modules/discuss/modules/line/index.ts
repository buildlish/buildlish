import { logger, Express } from '@buildlish/core'

export * from './models'
export { LineAdapter } from './services/LineAdapter'

/**
 * LINE submodule — LINE Messaging API as a first-class Discuss
 * channel. Own credential model + adapter + signature-verified
 * webhook.
 */
export class LineModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing LINE submodule...')
      const { registerLineModels } = await import('./models/index.js')
      await registerLineModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { LineAdapter } = await import('./services/LineAdapter.js')
      AdapterRegistry.register(LineAdapter)

      ChannelKindRegistry.register({
        code: 'line',
        displayName: 'LINE',
        icon: 'message-circle',
        color: '#06C755',
        direction: 'external',
        description: 'LINE Official Account messaging via the Messaging API.',
        category: 'messaging',
        sequence: 72,
        capabilities: { send_text: true, send_media: true, buttons: true },
        docsUrl: 'https://developers.line.biz/en/docs/messaging-api/',
        adapters: [
          {
            code: 'line',
            label: 'LINE Messaging API (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/line/webhook/{channelCode}',
            setupFields: [
              { key: 'lineChannelId', label: 'LINE channel ID', type: 'string', required: true },
              { key: 'channelSecret', label: 'Channel secret', type: 'secret', required: true },
              { key: 'channelAccessToken', label: 'Channel access token', type: 'secret', required: true },
            ],
            instructions: [
              'Create a Messaging API channel in the **LINE Developers Console**.',
              'Issue a long-lived channel access token and copy the channel secret.',
              'Set the webhook URL below and enable "Use webhook".',
            ],
          },
        ],
      })
      logger.info('   ↳ LineAdapter registered + kind registered')
      this.initialized = true
      logger.info('LINE submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize LINE submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createLineWebhookRouter } = await import('./routes/webhook.js')
      app.use('/api/line', createLineWebhookRouter())
      this.apisGenerated = true
      logger.info('LINE submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate LINE submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('LINE submodule has no seed data')
  }
}
