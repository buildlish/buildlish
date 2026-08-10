import { logger, Express } from '@buildlish/core'
import { registerSalesChannelModels } from './models'

export * from './models'

export class SalesChannelsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce SalesChannels submodule...')
    await registerSalesChannelModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce SalesChannels submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default SalesChannelsModule
