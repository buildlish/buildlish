import { logger, Express } from '@buildlish/core'

export * from './models'

export class ProjectPortalModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[project_portal] initializing...')

    const { registerProjectPortalModels } = await import('./models/index.js')
    await registerProjectPortalModels()

    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    this.initialized = true
    logger.info('[project_portal] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })

    // Custom portal routes (magic link, public previews)
    const { mountPortalRoutes } = await import('./routes/index.js')
    await mountPortalRoutes(app)

    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('[project_portal] seed data loaded via ModuleLoader from manifest data[]')
  }
}
