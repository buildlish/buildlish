import { logger, Express } from '@buildlish/core'

export * from './models'

/**
 * WhatsApp submodule of Discuss — first-class Meta Cloud API
 * integration with template support, 24h-window tracking, contact
 * profile caching, and per-conversation billing context.
 *
 * Why submodule rather than top-level? Because every model here
 * is a 1:1 extension of a discuss row — `wa_phone_numbers` extends
 * `discuss_channels`, `wa_conversation_windows` extends
 * `discuss_conversations`. The submodule pattern (analogous to
 * `finance/modules/accounting`) keeps the parent/child
 * relationship explicit in the file tree and makes it impossible
 * to enable WhatsApp without Discuss.
 *
 * Boot sequence:
 *   1. Register models + create tables
 *   2. Register WhatsAppMetaAdapter with Discuss's AdapterRegistry
 *      so any channel with `adapter='whatsapp_meta'` gets routed
 *      to us
 *   3. Seed default WhatsApp skills (template_pick, compose_with_
 *      window, author_template, consent_check) — idempotent on code
 *   4. SkillIndexer mirrors them into the knowledge graph so they
 *      surface via the AI's graph-walk
 */
export class WhatsAppModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing WhatsApp submodule...')
      const { registerWhatsAppModels } = await import('./models/index.js')
      await registerWhatsAppModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // Register the Meta Cloud API adapter with Discuss.
      try {
        const { AdapterRegistry, SendGuardRegistry } = await import('@buildlish/module-discuss')
        const { WhatsAppMetaAdapter } = await import('./services/WhatsAppMetaAdapter.js')
        AdapterRegistry.register(WhatsAppMetaAdapter)
        logger.info('   ↳ WhatsAppMetaAdapter registered with Discuss')
        // Enforce the 24h window: free text only inside it, templates
        // outside. Discuss core runs this before every WhatsApp send.
        const { WindowSendGuard } = await import('./services/WindowSendGuard.js')
        SendGuardRegistry.register(WindowSendGuard)
        logger.info('   ↳ WhatsApp window send-guard registered')
      } catch (e: any) {
        logger.warn('   ↳ Failed to register adapter/guard: ' + (e?.message || e))
      }

      // Seed default skills (idempotent on code) so the graph
      // immediately has WhatsApp-flavoured discovery candidates.
      try {
        const { WHATSAPP_SKILLS } = await import('./data/skills.js')
        // @ts-ignore — optional dep
        const ai = await import('@buildlish/module-ai').catch(() => null)
        if (ai) {
          const { AiSkill, SkillIndexer } = ai as any
          let inserted = 0
          for (const spec of WHATSAPP_SKILLS) {
            const existing: any[] = await (AiSkill as any).findAll({
              where: { code: spec.code }, limit: 1,
            } as any).catch(() => [])
            if (Array.isArray(existing) && existing.length > 0) continue
            const created = await (AiSkill as any).create(spec).catch(() => null)
            if (created) {
              inserted++
              if (SkillIndexer) await SkillIndexer.syncSkill(created.id).catch(() => null)
            }
          }
          logger.info(`   ↳ seeded ${inserted} default WhatsApp skills`)
        }
      } catch (e: any) {
        logger.warn('   ↳ WhatsApp skills seed skipped: ' + (e?.message || e))
      }

      this.initialized = true
      logger.info('WhatsApp submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize WhatsApp submodule', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating WhatsApp submodule APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      const { createWebhookRouter } = await import('./routes/webhook.js')
      const { createTemplatesRouter } = await import('./routes/templates.js')
      // Webhook route stays UNAUTHENTICATED — Meta hits it directly
      // and we verify via the hub.verify_token + X-Hub-Signature-256.
      app.use('/api/whatsapp', createWebhookRouter())
      app.use('/api/whatsapp', createTemplatesRouter())
      this.apisGenerated = true
      logger.info('WhatsApp submodule APIs generated')
    } catch (error) {
      logger.error('Failed to generate WhatsApp submodule APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding WhatsApp submodule data...')
    logger.info('WhatsApp submodule data seeded')
  }
}

export { WhatsAppMetaAdapter } from './services/WhatsAppMetaAdapter'
export { TemplateManager } from './services/TemplateManager'
export { WindowTracker } from './services/WindowTracker'
export { TemplateRenderer } from './services/TemplateRenderer'
