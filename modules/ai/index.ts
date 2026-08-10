import type { Express } from '@buildlish/core'
import { logger } from '@buildlish/core'
import { registerAiModels } from './models'
import { registerBuiltinProviders } from './services/providers'
import { SkillRegistry } from './services/SkillRegistry'
import { PolicyRunner } from './services/PolicyRunner'
import { InsightExtractor } from './services/InsightExtractor'
import { registerAiMcpTools } from './services/AiMcpTools'

/**
 * Mount one route module under /api/ai. Wrapped in try/catch so a
 * single broken router doesn't take the others down with it — every
 * outcome ends up in the server log so failures stop being silent
 * 404s on the client.
 */
async function mountRoute(
  label: string,
  modulePath: string,
  factoryName: string,
  app: Express,
): Promise<void> {
  try {
    const mod = (await import(modulePath)) as Record<string, unknown>
    const factory = mod[factoryName] as ((() => unknown) | undefined)
    if (typeof factory !== 'function') {
      logger.error(`[ai] ${label}: ${factoryName} not exported from ${modulePath}`)
      return
    }
    app.use('/api/ai', factory() as never)
    logger.info(`[ai] ${label} router mounted at /api/ai`)
  } catch (err: unknown) {
    logger.error(`[ai] ${label} router FAILED to mount`, err)
  }
}

/**
 * AiModule — boots the AI harness.
 *
 *   1. Register the eight AI models with ModelRegistry
 *   2. Wire the built-in LLM adapters into LLMProviderRegistry so
 *      any tenant row of `kind ∈ {claude, openai, ollama, custom}`
 *      resolves at call time.
 *   3. Discover skill / agent / policy artifacts under
 *      `modules/{any}/ai/` — DB rows upsert so the UI reflects
 *      what's shipping with each module.
 *
 * Other modules can drop an `ai/` subfolder and their artifacts get
 * picked up automatically — no registration boilerplate required.
 */
/**
 * IMPORTANT — methods are STATIC, not instance.
 *
 * ModuleLoader stores the class reference itself as `instance` (it
 * never calls `new`), then checks `typeof instance.initialize ===
 * 'function'`. Instance methods live on the prototype, so they're
 * invisible to that check; static methods are own-properties of the
 * class and pass. Match the pattern BuilderModule uses, or the
 * routes silently never mount — which is exactly what gives you
 * 404s on `/api/ai/providers` and `/api/ai/assistant`.
 */
export class AiModule {
  static async initialize(): Promise<void> {
    logger.info('🤖 Initializing AI module…')
    await registerAiModels()
    registerBuiltinProviders()
    PolicyRunner.start()
    InsightExtractor.start()
    // Rolling agent scoreboard — seeds from recent AiRun rows and
    // subscribes to lifecycle events so live runs keep it warm.
    // `agent_route` and admin UIs can read AgentScoreboard.scoreFor().
    try {
      const { AgentScoreboard } = await import('./services/AgentScoreboard.js')
      await AgentScoreboard.start()
      logger.info('   ↳ AgentScoreboard warmed')
    } catch (e: any) {
      logger.warn('   ↳ AgentScoreboard failed to start: ' + (e?.message || e))
    }
    registerAiMcpTools()
    // Register the namespace-organized tool surface (read.*, write.*,
    // sql.*, action.*, workflow.*, context.*) into ToolRegistry. Each
    // category lives in its own file under ./services/tools/ so the
    // catalog stays browsable and the permission model is per-namespace.
    try {
      const { registerNamespacedTools } = await import('./services/tools/index.js')
      registerNamespacedTools()
      logger.info('   ↳ namespaced tools registered (read/write/sql/action/workflow/context)')
    } catch (err: any) {
      logger.error('   ↳ namespaced tools failed to register', err)
    }
    try {
      const { bridgeMcpTools } = await import('./services/ToolRegistry.js')
      await bridgeMcpTools()
    } catch { /* AssistantPanel may not be installed everywhere */ }
    logger.info('✅ AI module initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    logger.info('🤖 Generating AI module APIs…')
    await mountRoute('graph',           './routes/graph.js',           'createGraphRouter',           app)
    await mountRoute('cost',            './routes/cost.js',             'createCostRouter',            app)
    await mountRoute('starter-prompts', './routes/starter-prompts.js', 'createStarterPromptsRouter', app)
    await mountRoute('agents',          './routes/agents.js',           'createAgentsRouter',          app)
    await mountRoute('feedback',        './routes/feedback.js',         'createFeedbackRouter',        app)
    await mountRoute('field',           './routes/field.js',            'createFieldRouter',           app)
    await mountRoute('memories',        './routes/memories.js',         'createMemoriesRouter',        app)
    await mountRoute('assistant',       './routes/assistant.js',       'createAssistantRouter',       app)
    logger.info('✅ AI module APIs generated (graph, cost, starter-prompts, agents, feedback, field, assistant)')
  }

  static async discoverSkills(modulesPath: string): Promise<void> {
    await SkillRegistry.discoverAll(modulesPath)
    try {
      const { registerSkillsAsMcpTools } = await import('./services/SkillMcpBridge.js')
      const { registered, errors } = registerSkillsAsMcpTools()
      logger.info(`[ai] skill MCP bridge — registered ${registered} skill(s) as tools`)
      for (const e of errors) logger.warn(`[ai] skill bridge failed for ${e.skill}: ${e.error}`)
    } catch (err: any) {
      logger.error('[ai] SkillMcpBridge failed to load', err)
    }
  }
}

// Re-export the public harness API for convenient downstream use:
//   import { LLMProviderRegistry, SecurityGate, AgentHarness, BaseSkill } from '@buildlish/module-ai'
export * from './services'
export * from './models'

// AssistantPanel — the global Claude/Bolt-style assistant surface.
// See modules/ai/components/AssistantPanel/README for the architecture.
export {
  AssistantPanel,
  AssistantTrigger,
  useAssistant,
  openAssistant,
  ToolRegistry,
} from './components/AssistantPanel'
export type {
  AssistantModel,
  AssistantContext,
  Turn,
  Block,
  ArtifactBlock,
  ApprovalBlock,
  ToolCallBlock,
  ToolResultBlock,
  ToolDefinition,
  ToolResult,
  ToolContext,
  ResolvedIdentity,
} from './components/AssistantPanel'

export default AiModule
