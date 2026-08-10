/**
 * ueeda.rental_pricing — Rate cards (daily / weekly / monthly), seasons, discounts, surge.
 *
 * Scaffolded. Models, views, menus, and APIs are stubs — fill in as you
 * build out this submodule.
 */
import { logger, Express } from '@buildlish/core'

export class UeedaRentalPricingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[ueeda.rental_pricing] initializing...')
    // const { registerRentalPricingModels } = await import('./models/index.js')
    // await registerRentalPricingModels()
    // const { BaseModel } = await import('@buildlish/core')
    // await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[ueeda.rental_pricing] initialized')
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
    logger.info('[ueeda.rental_pricing] seeding...')
  }
}
