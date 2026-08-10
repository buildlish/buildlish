import { logger, Express } from '@buildlish/core'

export * from './models'
export { WebWidgetAdapter } from './services/WebWidgetAdapter'

/**
 * Web Widget submodule — Chatwoot's flagship embeddable website
 * chat. Visitor-facing REST API + a dependency-free embed script
 * (served at /api/widget/:token/widget.js). Outbound is delivered
 * by polling (and a realtime event for websocket push).
 */
export class WebWidgetModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Web Widget submodule...')
      const { registerWebWidgetModels } = await import('./models/index.js')
      await registerWebWidgetModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      const { AdapterRegistry, ChannelKindRegistry } = await import('@buildlish/module-discuss')
      const { WebWidgetAdapter } = await import('./services/WebWidgetAdapter.js')
      AdapterRegistry.register(WebWidgetAdapter)

      ChannelKindRegistry.register({
        code: 'web_chat',
        displayName: 'Website chat',
        icon: 'message-circle',
        color: '#7C3AED',
        direction: 'external',
        description: 'Embeddable chat widget for your website — one script tag, visitor sessions, live replies.',
        category: 'messaging',
        sequence: 88,
        capabilities: { send_text: true, send_media: true, buttons: true },
        adapters: [
          {
            code: 'web_widget',
            label: 'Built-in widget (recommended)',
            recommended: true,
            webhookPathTemplate: '/api/widget/{channelCode}/widget.js',
            setupFields: [
              { key: 'websiteToken', label: 'Website token', type: 'string', required: true, placeholder: 'site_xxx' },
              { key: 'allowedOrigins', label: 'Allowed origins (CSV)', type: 'string', required: true, placeholder: 'https://example.com' },
              { key: 'widgetColor', label: 'Widget color', type: 'string', required: false, placeholder: '#7C3AED' },
              { key: 'welcomeTitle', label: 'Welcome title', type: 'string', required: false },
            ],
            instructions: [
              'Add this one line to your site: `<script src="<your-host>/api/widget/<websiteToken>/widget.js" async></script>`',
              'List the site\'s origin(s) under Allowed origins so the widget can call the API.',
            ],
          },
        ],
      })
      logger.info('   ↳ WebWidgetAdapter registered + kind registered')
      this.initialized = true
      logger.info('Web Widget submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Web Widget submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      const { createWidgetRouter } = await import('./routes/widget.js')
      app.use('/api', createWidgetRouter())
      this.apisGenerated = true
      logger.info('Web Widget submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate Web Widget submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Web Widget submodule has no seed data')
  }
}
