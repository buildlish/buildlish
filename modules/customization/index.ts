import { logger, Express } from '@buildlish/core'

export * from './models'
export * from './src/types.js'
export { customizationRegistry } from './src/registry.js'
export { applyPack, reapplyAllActivePacks } from './src/applier.js'
export { importPack, exportPack, diffPacks } from './src/packIO.js'

export class CustomizationModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing UI Customization module...')

      const { registerCustomizationModels } = await import('./models/index.js')
      await registerCustomizationModels()

      const { BaseModel } = await import('@buildlish/core/model')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('UI Customization module initialized')
    } catch (error) {
      logger.error('Failed to initialize Customization module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Customization module APIs...')

      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      // Pack-level endpoints: import / export / apply / drift. Mounted at
      // /api/customization (not under /api/v1/...) because they're
      // process-level operations, not generic CRUD on a model row.
      const { createPacksRouter } = await import('./routes/packs.js')
      app.use('/api/customization', createPacksRouter())

      // Warm the in-memory registry from whatever packs are already
      // active in the DB. Safe to skip if no packs exist — the
      // applier returns { packs: 0 } and the rest of boot continues
      // without overlays.
      try {
        const { reapplyAllActivePacks } = await import('./src/applier.js')
        const result = await reapplyAllActivePacks()
        if (result.packs > 0) {
          logger.info(`[customization] warmed ${result.packs} active pack(s) at boot`)
        }
      } catch (err: any) {
        logger.warn('[customization] boot-time pack warm-up skipped', { error: err?.message })
      }

      this.apisGenerated = true
      logger.info('Customization module APIs generated (packs at /api/customization)')
    } catch (error) {
      logger.error('Failed to generate Customization module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Customization module data...')
    // No seed data — packs are user-authored or imported from files.
    logger.info('Customization module data seeded')
  }
}
