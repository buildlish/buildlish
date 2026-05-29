import { logger, Express } from '@buildlish/core'

export * from './models'
export { allPlatformViews } from './views'
export { menus as platformMenus } from './menus'

export class PlatformModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Platform module...')

      const { registerPlatformModels } = await import('./models/index.js')
      await registerPlatformModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Platform module initialized')
    } catch (error) {
      logger.error('Failed to initialize Platform module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Platform module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      this.apisGenerated = true
      logger.info('Platform module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Platform module APIs', error)
      throw error
    }
  }

  /**
   * Seed runs on every install but the underlying ModuleLoader treats
   * data/*.ts records as idempotent upserts keyed by xmlid. Nothing here
   * touches user data — only the plan catalog and role catalog rows
   * shipped with the module.
   */
  static async seed(): Promise<void> {
    logger.info('Platform module seed handled by ModuleLoader via manifest.data[]')
  }
}
