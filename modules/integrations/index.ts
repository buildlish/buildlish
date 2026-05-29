import { logger, Express } from '@buildlish/core'
import { harRoutes } from './src/routes'

export * from './models'
export { harRoutes }

/**
 * IntegrationsModule — registers models + mounts the HAR upload API
 * under `/api/integrations`. CRUD over the four models comes for free
 * via the auto-API generator at `/api/v1/integrations` etc., so this
 * class only owns lifecycle + the custom HAR endpoints.
 */
export class IntegrationsModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Integrations module...')

      const { registerIntegrationsModels } = await import('./models/index.js')
      await registerIntegrationsModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Integrations module initialized')
    } catch (error) {
      logger.error('Failed to initialize Integrations module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Integrations module APIs...')
      const { ApiRouter, apiAuthenticate } = await import('@buildlish/core')

      // CRUD on every model — auto-generated.
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      // Custom HAR endpoints (upload, slim-list of requests). Mounted
      // behind the same JWT auth as the rest of the platform.
      app.use('/api/integrations', apiAuthenticate, harRoutes)

      this.apisGenerated = true
      logger.info('Integrations module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Integrations module APIs', error)
      throw error
    }
  }
}
