import { logger, Express } from '@buildlish/core'

export * from './models'

/**
 * Discuss module — unified inbox + team chat.
 *
 * One Conversation/Message data model spans every channel
 * (external messaging platforms via Composio, plus internal team
 * chat). Channel adapters handle wire formats; the InboxRouter
 * dedups + routes; the OutboxDispatcher sends + tracks delivery.
 *
 * Boot:
 *   1. Register models + create tables
 *   2. Register built-in adapters (InternalAdapter, ComposioAdapter)
 *   3. Mount inbox + webhook routes
 *
 * The agent layer (Phase 4) attaches via the existing AiPolicy
 * infrastructure on `discuss.message.inbound` so policy edits
 * don't require code changes.
 */
export class DiscussModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Discuss module...')
      const { registerDiscussModels } = await import('./models/index.js')
      await registerDiscussModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      // Register built-in adapters.
      const { AdapterRegistry } = await import('./services/AdapterRegistry.js')
      const { InternalAdapter } = await import('./services/adapters/InternalAdapter.js')
      const { ComposioAdapter } = await import('./services/adapters/ComposioAdapter.js')
      const { CustomAdapter } = await import('./services/adapters/CustomAdapter.js')
      AdapterRegistry.register(InternalAdapter)
      AdapterRegistry.register(ComposioAdapter)
      AdapterRegistry.register(CustomAdapter)
      logger.info('   ↳ adapters registered (internal, composio, custom_webhook)')

      // Seed the channel-kind marketplace so the wizard has
      // something to show. Plugins / submodules can call
      // ChannelKindRegistry.register() to add their own kinds at
      // boot — same pattern as adapters.
      try {
        const { registerBuiltinChannelKinds } = await import('./services/ChannelKindRegistry.js')
        registerBuiltinChannelKinds()
        logger.info('   ↳ builtin channel kinds registered')
      } catch (e: any) {
        logger.warn('   ↳ channel kinds seed failed: ' + (e?.message || e))
      }

      // Start the AI bridge so inbound messages auto-route to the
      // channel's default agent (which drafts → pending approval).
      try {
        const { DiscussAgentBridge } = await import('./services/DiscussAgentBridge.js')
        DiscussAgentBridge.start()
        logger.info('   ↳ DiscussAgentBridge listening for inbound')
      } catch (e: any) {
        logger.warn('   ↳ DiscussAgentBridge unavailable: ' + (e?.message || e))
      }

      // Seed default skills (idempotent on code) so a fresh tenant
      // gets discuss.classify_intent / draft_reply / summarize_thread
      // / pick_next_stage / translate / convert_to_lead out of the box.
      try {
        const { DISCUSS_SKILLS } = await import('./data/skills.js')
        // @ts-ignore — optional dep
        const ai = await import('@buildlish/module-ai').catch(() => null)
        if (ai) {
          const { AiSkill } = ai as any
          let inserted = 0
          for (const spec of DISCUSS_SKILLS) {
            const existing: any[] = await (AiSkill as any).findAll({
              where: { code: spec.code }, limit: 1,
            } as any).catch(() => [])
            if (Array.isArray(existing) && existing.length > 0) continue
            await (AiSkill as any).create(spec).catch(() => null)
            inserted++
          }
          logger.info(`   ↳ seeded ${inserted} default discuss skills`)
          // Index newly seeded skills into the knowledge graph.
          try {
            const { SkillIndexer } = (ai as any)
            if (SkillIndexer) {
              for (const spec of DISCUSS_SKILLS) {
                const rows: any[] = await (AiSkill as any).findAll({
                  where: { code: spec.code }, limit: 1,
                } as any).catch(() => [])
                if (Array.isArray(rows) && rows.length > 0) {
                  await SkillIndexer.syncSkill(rows[0].id).catch(() => null)
                }
              }
            }
          } catch { /* tolerate */ }
        }
      } catch (e: any) {
        logger.warn('   ↳ default skills seed skipped: ' + (e?.message || e))
      }

      this.initialized = true
      logger.info('Discuss module initialized')
    } catch (error) {
      logger.error('Failed to initialize Discuss module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating Discuss module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      const { createInboxRouter } = await import('./routes/inbox.js')
      const { createWebhooksRouter } = await import('./routes/webhooks.js')
      const { createKindsRouter } = await import('./routes/kinds.js')
      app.use('/api/discuss', createInboxRouter())
      app.use('/api/discuss', createWebhooksRouter())
      app.use('/api/discuss', createKindsRouter())
      this.apisGenerated = true
      logger.info('Discuss module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Discuss module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Discuss module data...')
    logger.info('Discuss module data seeded')
  }
}

export { AdapterRegistry } from './services/AdapterRegistry'
export type { ChannelAdapter, NormalizedInbound, NormalizedDelivery, ChannelCapabilities, WebhookContext, PollContext } from './services/AdapterRegistry'
export { InboxRouter } from './services/InboxRouter'
export { OutboxDispatcher } from './services/OutboxDispatcher'
export { ChannelKindRegistry, registerBuiltinChannelKinds } from './services/ChannelKindRegistry'
export type { ChannelKindManifest } from './services/ChannelKindRegistry'
export { ContactResolver } from './services/ContactResolver'
export type { ResolveInput, ResolveResult } from './services/ContactResolver'
export { DeliveryTracker } from './services/DeliveryTracker'
export { SendGuardRegistry } from './services/SendGuardRegistry'
export type { SendGuard, SendVerdict } from './services/SendGuardRegistry'
export { emitDiscussEvent } from './services/events'
