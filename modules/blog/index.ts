import { logger, Express } from '@buildlish/core'

export * from './models'

export class BlogModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing blog module...')
      const { registerBlogModels } = await import('./models')
      await registerBlogModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('blog module initialized')
    } catch (error) {
      logger.error('Failed to initialize blog module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating blog module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })
      this.apisGenerated = true
      logger.info('blog module APIs generated')
    } catch (error) {
      logger.error('Failed to generate blog APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding blog module data...')

    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const ReportFolder = ModelRegistry.get('report_folders')
      if (ReportFolder) {
        const existing = await ReportFolder.findOne({ code: 'blog' }).catch(() => null)
        if (!existing) {
          await ReportFolder.create({
            name: 'Blog Reports',
            code: 'blog',
            icon: 'file-text',
            module: 'blog',
            sequence: 20,
            isSystem: true,
          })
          logger.info('Seeded blog report folder')
        }
      }
    } catch (error) {
      logger.warn('Could not seed blog report folder', error)
    }

    logger.info('blog module data seeded')
  }
}
