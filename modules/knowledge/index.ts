import { logger, Express } from '@buildlish/core'

export * from './models'

/**
 * Knowledge module — unified graph of nodes (workspace / module /
 * model / field / relation / skill / entry / strategy / playbook /
 * report / tag / collection) and links (wiki / attached / cited /
 * derived / tagged).
 *
 * The graph is the AI's discovery substrate: every Yahya turn that
 * has a focal context asks `KnowledgeGraph.slice()` for a k-hop
 * neighbourhood, ranks by score, and feeds it into the prompt.
 * That replaces the prior "list every skill and let the model
 * pick" — context cost drops sharply and discovery becomes
 * topological rather than keyword.
 *
 * Boot sequence:
 *   1. Register models (idempotent)
 *   2. Create tables (idempotent via BaseModel.createAllTables)
 *   3. Auto-seed schema nodes — one per registered model + each
 *      of its fields + each reference relation. This populates
 *      the workspace's structural graph so the AI can navigate
 *      without explicit human edges.
 *   4. (deferred to graph hook) ai-skill / strategy / playbook /
 *      report indexers fire on row save.
 */
export class KnowledgeModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Knowledge module...')
      const { registerKnowledgeModels } = await import('./models/index.js')
      await registerKnowledgeModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      // NOTE: SchemaNodeSeeder used to run here, but `initialize()`
      // executes per-module DURING the boot sequence — at which
      // point ModelRegistry only contains models whose modules
      // loaded BEFORE knowledge. We'd end up with a graph that
      // sees `base`/`ai` but not `crm`/`discuss`/`finance` etc.
      //
      // Solution: defer the seed to AFTER all modules complete.
      // generateApis() runs late in the boot pipeline (after every
      // module's initialize), so we kick it from there instead.
      this.initialized = true
      logger.info('Knowledge module initialized')
    } catch (error) {
      logger.error('Failed to initialize Knowledge module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating Knowledge module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      // Mount the graph-traversal + entries routes — these are
      // hand-rolled (not auto-generated) because they don't fit
      // CRUD patterns and need to talk to KnowledgeGraph directly.
      const { createEntriesRouter } = await import('./routes/entries.js')
      const { createGraphRouter } = await import('./routes/graph.js')
      app.use('/api/knowledge', createEntriesRouter())
      app.use('/api/knowledge', createGraphRouter())

      // Late-bind the schema seed. By the time generateApis() runs,
      // every other module's initialize() has completed and their
      // models are in ModelRegistry — the seeder can now see the
      // full workspace schema and build a real graph.
      //
      // Fire-and-forget: a seeder failure shouldn't 500 the route
      // mount. Errors surface in the gateway log; the graph just
      // stays empty until a re-seed runs.
      Promise.resolve().then(async () => {
        try {
          const { SchemaNodeSeeder } = await import('./services/SchemaNodeSeeder.js')
          await SchemaNodeSeeder.seedAll()
          logger.info('Knowledge schema nodes seeded from ModelRegistry')
        } catch (e: any) {
          logger.warn('Knowledge SchemaNodeSeeder failed: ' + (e?.message || e))
        }
      })

      this.apisGenerated = true
      logger.info('Knowledge module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Knowledge module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Knowledge module data...')
    logger.info('Knowledge module data seeded')
  }
}

export { KnowledgeGraph } from './services/KnowledgeGraph'
export { WikiLinkParser } from './services/WikiLinkParser'
export { EntryIndexer } from './services/EntryIndexer'
