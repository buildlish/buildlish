import { logger, Express } from '@buildlish/core'

export * from './models'
export { ReductoClient, ReductoApiError } from './src/ReductoClient'
export type {
  UploadResult, ParseResponse, ParseChunk, ParseUsage,
  ExtractResponse, SplitResponse, PipelineResponse, ClientOptions,
} from './src/ReductoClient'
export { ReductoExtractionProvider } from './src/ReductoExtractionProvider'

/**
 * ReductoModule — connects Buildlish documents to Reducto's parsing API.
 *
 *   initialize(): register models, register the extraction provider with
 *                 the documents module so documents whose
 *                 DocumentType.extractionTemplate.kind === 'reducto' are
 *                 picked up automatically by the existing pipeline.
 *   generateApis(): mount standard CRUD routes for credentials/configs/jobs.
 *   seed(): handled by ModuleLoader from data/.
 */
export class ReductoModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[reducto] initializing...')

    const { registerReductoModels } = await import('./models/index.js')
    await registerReductoModels()

    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    // Register with documents' extraction dispatcher. Imported lazily so
    // the docs module isn't a hard load-order dependency at boot time —
    // if documents loads after reducto, the provider registers as soon
    // as the import resolves.
    try {
      const docs: any = await import('@buildlish/module-documents')
      const { ReductoExtractionProvider } = await import('./src/ReductoExtractionProvider.js')
      if (typeof docs.registerExtractionProvider === 'function') {
        docs.registerExtractionProvider(new ReductoExtractionProvider())
        logger.info('[reducto] extraction provider registered with documents module')
      } else {
        logger.warn('[reducto] @buildlish/module-documents missing registerExtractionProvider — provider not wired')
      }
    } catch (err: any) {
      logger.warn(`[reducto] documents module not available at init: ${err?.message}`)
    }

    this.initialized = true
    logger.info('[reducto] initialized')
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
    logger.info('[reducto] seed handled by ModuleLoader via data/')
  }
}

export default ReductoModule
