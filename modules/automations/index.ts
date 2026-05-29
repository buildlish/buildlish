import type { Express } from '@buildlish/core'
import { logger } from '@buildlish/core'
import { AutomationsService } from './services/AutomationsService'

/**
 * AutomationsModule — embeds Activepieces as Buildlish's automation
 * surface. Initialisation just announces the mode; pieces are
 * registered by individual modules via AutomationsService.registerPiece
 * during their own initialize().
 */
export class AutomationsModule {
  async initialize(): Promise<void> {
    const health = await AutomationsService.healthcheck()
    logger.info(`[automations] mode=${health.mode} ok=${health.ok}${health.detail ? ` (${health.detail})` : ''}`)
  }

  async generateApis(app: Express): Promise<void> {
    try {
      const { createAutomationsRouter } = (await import('./routes/automations.js')) as {
        createAutomationsRouter: () => unknown
      }
      app.use('/api/automations', createAutomationsRouter() as never)
      logger.info('[automations] router mounted at /api/automations')
    } catch (err) {
      logger.error('[automations] router FAILED to mount', err as Error)
    }
  }
}

export * from './services'
export default AutomationsModule
