import { logger, Express } from '@buildlish/core'

export * from './models'
export { TelegramAdapter } from './services/TelegramAdapter'

/**
 * Telegram submodule — first-class Telegram Bot API channel for
 * Discuss. Own credential model + adapter + webhook; shares the
 * Conversation/Message model and InboxRouter like every channel.
 */
export class TelegramModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Telegram submodule...')
      const { registerTelegramModels } = await import('./models/index.js')
      await registerTelegramModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { TelegramAdapter } = await import('./services/TelegramAdapter.js')
      AdapterRegistry.register(TelegramAdapter)

      ChannelKindRegistry.register({
        code: 'telegram',
        displayName: 'Telegram',
        icon: 'send',
        color: '#0088CC',
        direction: 'external',
        description: 'Bot-style messaging with inline keyboards and large media — direct Bot API.',
        category: 'messaging',
        sequence: 86,
        capabilities: { send_text: true, send_media: true, buttons: true },
        docsUrl: 'https://core.telegram.org/bots/api',
        adapters: [
          {
            code: 'telegram_bot',
            label: 'Telegram Bot API (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/telegram/webhook/{channelCode}',
            setupFields: [
              { key: 'botToken', label: 'Bot token (from @BotFather)', type: 'secret', required: true },
              { key: 'secretToken', label: 'Webhook secret token', type: 'string', required: false, help: 'Any random string — set it via setWebhook so we can verify callbacks.' },
            ],
            instructions: [
              'Create a bot with **@BotFather** and copy its token.',
              'Call `setWebhook` with the URL below and your secret token.',
            ],
          },
          {
            code: 'composio',
            label: 'Composio bridge',
            webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=telegram',
            setupFields: [
              { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
              { key: 'botToken', label: 'Bot token', type: 'secret', required: true },
            ],
          },
        ],
      })
      logger.info('   ↳ TelegramAdapter registered + kind upgraded')
      this.initialized = true
      logger.info('Telegram submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Telegram submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createTelegramWebhookRouter } = await import('./routes/webhook.js')
      app.use('/api/telegram', createTelegramWebhookRouter())
      this.apisGenerated = true
      logger.info('Telegram submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Telegram submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Telegram submodule has no seed data')
  }
}
