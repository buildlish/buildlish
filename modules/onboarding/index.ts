import { logger, Express } from '@buildlish/core'

export * from './models'
export { TenantProvisioner } from './src/TenantProvisioner'

/**
 * Onboarding — AI consultant + tenant provisioner.
 *
 * Boot wires four parts:
 *   1. Model registry: business_profiles, onboarding_sessions/messages,
 *      configuration_plans, business_recipes, ui_tours/ui_tour_steps.
 *   2. Skills: update_profile, score_recipes, propose_plan, apply_plan,
 *      start_tour, highlight_ui — auto-discovered by SkillRegistry from
 *      ./ai/skills/*.ts.
 *   3. Agents: BusinessConsultant, PlanArchitect, Provisioner, Guide —
 *      auto-discovered from ./ai/agents/index.ts.
 *   4. CRUD APIs: ApiRouter mounts /api/v1/{table}/... for every model
 *      so the chat UI (and external clients) can read recipes, drive
 *      sessions, and stream messages.
 *
 * The MCP exposure of every model (so agents can read/write any record)
 * is handled centrally by MCPServer.build() during core boot — we don't
 * register anything per-model here.
 */
export class OnboardingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[onboarding] initializing...')
    const { registerOnboardingModels } = await import('./models/index.js')
    await registerOnboardingModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[onboarding] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter, apiAuthenticate } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    // Mount the consultative chat endpoints
    const { onboardingRoutes } = await import('./routes/onboarding.js')
    app.use('/api/onboarding', apiAuthenticate, onboardingRoutes)

    this.apisGenerated = true
    logger.info('[onboarding] APIs mounted at /api/onboarding')
  }

  static async seed(): Promise<void> {
    // Recipes + tours + localizations are loaded from manifest.data
    // paths by ModuleLoader, so no per-call seeding here.
    logger.info('[onboarding] seed: data files referenced via manifest')
  }
}
