import { logger, Express } from '@buildlish/core'

// Export all models
export * from './models'

// Module initialization
export class BuilderModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🔨 Initializing Builder module...')

      const { registerBuilderModels } = await import('./models/index.js')
      await registerBuilderModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Builder module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Builder module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) {
      return
    }

    if (!this.initialized) {
      await this.initialize()
    }

    try {
      logger.info('🔨 Generating Builder module APIs...')

      const { ApiRouter } = await import('@buildlish/core')

      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })

      // Mount custom builder routes (SSE chat, deploy, etc.)
      const { builderRoutes } = await import('./routes/builder.js')
      const { apiAuthenticate } = await import('@buildlish/core')
      app.use('/api/builder', apiAuthenticate, builderRoutes)

      // Mount Co-Pilot routes (analyze, scaffold, reverse-engineer)
      try {
        const { copilotRoutes } = await import('./routes/copilot.js')
        app.use('/api/builder/copilot', apiAuthenticate, copilotRoutes)
        logger.info('Co-Pilot routes mounted')
      } catch (e: any) {
        logger.warn(`Co-Pilot routes not available: ${e.message}`)
      }

      // Mount Planner routes (plan generation, diagrams, build from plan)
      try {
        const { plannerRoutes } = await import('./routes/planner.js')
        app.use('/api/builder/planner', apiAuthenticate, plannerRoutes)
        logger.info('Planner routes mounted')
      } catch (e: any) {
        logger.warn(`Planner routes not available: ${e.message}`)
      }

      this.apisGenerated = true
      logger.info('✅ Builder module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Builder module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('🔨 Seeding Builder module data...')
    // App, menus, views, and data are seeded by ModuleLoader from manifest.json
    logger.info('✅ Builder module data seeded successfully')
  }
}
