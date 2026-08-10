import { logger, Express } from '@buildlish/core'
export * from './models'

export class ContractorsModule {
  private static initialized = false
  private static apisGenerated = false
  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.contractors] initializing...')
    const { registerContractorsModels } = await import('./models/index.js')
    await registerContractorsModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[hrms.contractors] initialized')
  }
  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, { prefix: '/api/v1', enableAuth: true, enableValidation: true, enablePagination: true, enableSorting: true, enableFiltering: true })
    this.apisGenerated = true
  }
  static async seed(): Promise<void> { logger.info('[hrms.contractors] no seed data yet') }
}
