import { logger, Express } from '@buildlish/core'

export * from './models'
export * from './src/sdk'
export * from './src/validation'
export * from './src/extraction'
export { documents } from './src/sdk'

export class DocumentsModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[documents] initializing...')
    const { registerDocumentsModels } = await import('./models/index.js')
    await registerDocumentsModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[documents] initialized')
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
    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('[documents] seed handled by ModuleLoader via data/')
  }
}
