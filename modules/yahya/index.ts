import type { Express } from '@buildlish/core'
import { registerYahyaModels } from './models'
import { AdapterRegistry } from './services/ChannelAdapter'
import { SlackAdapter } from './services/adapters/SlackAdapter'
import { createWebhooksRouter } from './routes/webhooks'
import { registerYahyaTools } from './services/YahyaTools'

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
    // Register the MCP tools that let AgentHarness actually act through
    // Yahya — send replies, ask approval, look up context. Until this
    // call runs the harness has no way to write back through Slack /
    // WhatsApp / Telegram / email, and inbound runs end silently.
    registerYahyaTools()
    logger.info('✅ Yahya module initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    const { logger } = await import('@buildlish/core')
    app.use('/api/yahya', createWebhooksRouter())

    // ── Build mode: artifact storage + preview engine ────────
    // Lazy-imported so workspaces that only chat with Yahya
    // don't pay the bundler / typechecker load cost.
    try {
      const { createArtifactsRouter } = await import('./routes/artifacts.js')
      const { createPreviewRouter } = await import('./routes/preview.js')
      app.use('/api/yahya', createArtifactsRouter())
      app.use('/api/yahya', createPreviewRouter())
      logger.info('   ↳ artifacts + preview engine mounted')
    } catch (err: any) {
      logger.warn?.('Yahya preview routes failed to mount: ' + (err?.message || err))
    }

    logger.info('✅ Yahya module APIs generated (webhooks + artifacts + preview at /api/yahya)')
  }
}

export * from './services'
export * from './models'
export { ArtifactStore } from './services/ArtifactStore'
export { PreviewBundler } from './services/preview/PreviewBundler'
export { TypeChecker } from './services/preview/TypeChecker'
export { TestRunner } from './services/preview/TestRunner'

export default YahyaModule
