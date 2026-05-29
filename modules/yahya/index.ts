import type { Express } from '@buildlish/core'
import { registerYahyaModels } from './models'
import { AdapterRegistry } from './services/ChannelAdapter'
import { SlackAdapter } from './services/adapters/SlackAdapter'
import { createWebhooksRouter } from './routes/webhooks'

/**
 * YahyaModule — the messaging-as-UI gateway.
 *
 *   initialize(): register models + built-in channel adapters
 *   generateApis(): mount POST /api/yahya/webhooks/:channelCode
 *
 * Adapters for other platforms (WhatsApp, Telegram, Teams, email)
 * register via AdapterRegistry.register() from their own modules
 * (or from a follow-up PR here).
 */
/**
 * Static methods — ModuleLoader inspects the class itself, not an
 * instance. See modules/ai/index.ts for the long version.
 */
export class YahyaModule {
  static async initialize(): Promise<void> {
    const { logger } = await import('@buildlish/core')
    logger.info('🌸 Initializing Yahya module…')
    await registerYahyaModels()
    AdapterRegistry.register(new SlackAdapter())
    logger.info('✅ Yahya module initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    const { logger } = await import('@buildlish/core')
    app.use('/api/yahya', createWebhooksRouter())
    logger.info('✅ Yahya module APIs generated (webhooks at /api/yahya)')
  }
}

export * from './services'
export * from './models'

export default YahyaModule
