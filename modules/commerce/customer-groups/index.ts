import { logger, Express } from '@buildlish/core'
import { registerCustomerGroupModels } from './models'

export * from './models'
export { CustomerGroupResolver } from './services/CustomerGroupResolver'

export class CustomerGroupsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce CustomerGroups submodule...')
    await registerCustomerGroupModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('Commerce CustomerGroups submodule initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createCustomerGroupsRouter } = await import('./routes/groups.js')
    app.use('/api/commerce', createCustomerGroupsRouter())
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default CustomerGroupsModule
