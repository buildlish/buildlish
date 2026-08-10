import { logger, Express } from '@buildlish/core'
import { registerMobileSoftModels } from './models'

export * from './models'

/**
 * Mobile Soft — IMEI-tracked mobile-phone retail suite (Buildlish
 * rebuild of MobiSoft).
 *
 * Boot:
 *   1. Register all 11 models + create tables
 *   2. Seed HEAD OFFICE branch + default Chart of Accounts (data/)
 *   3. Mount standard CRUD at /api/v1
 *
 * Menus, views and seed data are picked up by ModuleLoader from
 * menus/index.ts, views/index.ts and the manifest `data` array.
 */
export class MobileSoftModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Mobile Soft module...')
      await registerMobileSoftModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('Mobile Soft module initialized')
    } catch (error) {
      logger.error('Failed to initialize Mobile Soft module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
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
      logger.info('Mobile Soft module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Mobile Soft module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('[mobile_soft] seed handled by ModuleLoader via data/')
  }
}
