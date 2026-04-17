import { logger, Express } from '@buildlish/core'

export * from './models'

export class MakerModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('[Maker] Initializing Maker engine (Studio backend)...')

      // 1. Register maker models
      const { registerMakerModels } = await import('./models/index.js')
      await registerMakerModels()

      // 2. Create maker tables
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // 3. Load dynamic models created by Maker
      const { MakerModelLoader } = await import('./services/MakerModelLoader.js')
      await MakerModelLoader.loadAll()

      // 4. Load custom fields on existing models
      const { MakerFieldLoader } = await import('./services/MakerFieldLoader.js')
      await MakerFieldLoader.loadAll()

      // 5. Initialize automation engine
      const { AutomationEngine } = await import('./services/AutomationEngine.js')
      await AutomationEngine.initialize()

      // 6. Re-create tables to pick up custom field columns
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('[Maker] Maker engine initialized (Studio backend ready)')
    } catch (error) {
      logger.error('[Maker] Failed to initialize Maker module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return

    if (!this.initialized) {
      await this.initialize()
    }

    try {
      logger.info('[Maker] Generating Maker APIs...')

      const { ApiRouter } = await import('@buildlish/core')

      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      // Mount custom maker routes
      const { makerRoutes } = await import('./routes/maker.js')
      const { apiAuthenticate } = await import('@buildlish/core')
      app.use('/api/maker', apiAuthenticate, makerRoutes)

      this.apisGenerated = true
      logger.info('[Maker] Maker APIs generated successfully')
    } catch (error) {
      logger.error('[Maker] Failed to generate Maker APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('[Maker] Seeding Maker module data...')
    // App, menus, views seeded by ModuleLoader from manifest.json
    logger.info('[Maker] Maker module data seeded successfully')
  }
}
