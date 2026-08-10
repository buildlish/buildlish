/**
 * ueeda.fleet_service_packages — Prepaid service plans (e.g. 5-year / 100k km bundle).
 *
 * Scaffolded. Models, views, menus, and APIs are stubs — fill in as you
 * build out this submodule.
 */
import { logger, Express } from '@buildlish/core'

export class UeedaFleetServicePackagesModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[ueeda.fleet_service_packages] initializing...')
    // const { registerFleetServicePackagesModels } = await import('./models/index.js')
    // await registerFleetServicePackagesModels()
    // const { BaseModel } = await import('@buildlish/core')
    // await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[ueeda.fleet_service_packages] initialized')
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
    logger.info('[ueeda.fleet_service_packages] seeding...')
  }
}
