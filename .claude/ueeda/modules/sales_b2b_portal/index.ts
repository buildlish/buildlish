/**
 * ueeda.sales_b2b_portal — B2B customer self-service portal — fleet view, invoices, support.
 *
 * Scaffolded. Models, views, menus, and APIs are stubs — fill in as you
 * build out this submodule.
 */
import { logger, Express } from '@buildlish/core'

export class UeedaSalesB2bPortalModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[ueeda.sales_b2b_portal] initializing...')
    // const { registerSalesB2bPortalModels } = await import('./models/index.js')
    // await registerSalesB2bPortalModels()
    // const { BaseModel } = await import('@buildlish/core')
    // await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[ueeda.sales_b2b_portal] initialized')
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
    logger.info('[ueeda.sales_b2b_portal] seeding...')
  }
}
