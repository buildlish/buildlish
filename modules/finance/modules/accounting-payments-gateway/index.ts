import { logger, Express } from '@buildlish/core'
export * from './models'

export class AccountingPaymentsGatewayModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[accounting-payments-gateway] initializing...')
    const { registerAccountingPaymentsGatewayModels } = await import('./models/index.js')
    await registerAccountingPaymentsGatewayModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[accounting-payments-gateway] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1', enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    this.apisGenerated = true
  }

  static async seed(): Promise<void> { logger.info('[accounting-payments-gateway] no seed') }
}
