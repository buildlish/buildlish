import { logger } from '@buildlish/core'

export * from './models'
export { BaseMetaAdapter } from './services/BaseMetaAdapter'
export { MetaGraphClient } from './services/MetaGraphClient'
export type { GraphSendResult } from './services/MetaGraphClient'
export { createMetaWebhookRouter } from './routes/webhook'

/**
 * Meta base submodule — the shared parent for Messenger, Instagram,
 * and Facebook.
 *
 * It is NOT a channel itself. It ships the pieces the three Meta
 * children inherit: the `meta_connections` credential table, the
 * `BaseMetaAdapter` class, the `MetaGraphClient`, and the shared
 * two-phase webhook factory. Each child submodule (messenger /
 * instagram / facebook) depends on this one and contributes only
 * its adapter subclass + channel-kind registration.
 *
 * Boot just registers the shared model + table. Children register
 * their adapters with Discuss's AdapterRegistry at their own boot.
 */
export class MetaModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Meta base submodule...')
      const { registerMetaModels } = await import('./models/index.js')
      await registerMetaModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()
      this.initialized = true
      logger.info('Meta base submodule initialized')
    } catch (error) {
      logger.error('Failed to initialize Meta base submodule', error)
      throw error
    }
  }

  static async generateApis(): Promise<void> {
    // No routes of its own — children mount createMetaWebhookRouter().
  }

  static async seed(): Promise<void> {
    logger.info('Meta base submodule has no seed data')
  }
}
