import { logger, Express } from '@buildlish/core'
import { registerImportExportModels } from './models'

export * from './models'
export { ImportEngine } from './services/ImportEngine'
export { ExportEngine } from './services/ExportEngine'
export { CSVParser } from './services/CSVParser'

export class ImportExportModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce ImportExport submodule...')
    await registerImportExportModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce ImportExport submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createImportExportRouter } = await import('./routes/import-export.js')
    app.use('/api/commerce', createImportExportRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default ImportExportModule
