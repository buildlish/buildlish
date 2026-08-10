/**
 * ueeda.saudi_yakeen — National ID / Iqama identity verification.
 *
 * Scaffolded. Models, views, menus, and APIs are stubs — fill in as you
 * build out this submodule.
 */
import { logger, Express } from '@buildlish/core'

export class UeedaSaudiYakeenModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[ueeda.saudi_yakeen] initializing...')
    // const { registerSaudiYakeenModels } = await import('./models/index.js')
    // await registerSaudiYakeenModels()
    // const { BaseModel } = await import('@buildlish/core')
    // await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[ueeda.saudi_yakeen] initialized')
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
    logger.info('[ueeda.saudi_yakeen] seeding...')
  }
}
