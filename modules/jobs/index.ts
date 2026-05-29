import type { Express } from '@buildlish/core'
import { logger } from '@buildlish/core'
import { JobsService } from './services/JobsService'

/**
 * JobsModule — boots Buildlish's durable-jobs façade.
 *
 *   1. Logs the runtime mode (inline vs remote Trigger.dev) so the
 *      operator sees at a glance whether durable execution is on.
 *   2. Mounts a tiny `/api/jobs` router for the admin UI (list tasks,
 *      list schedules, health check). All actual execution happens on
 *      the Trigger.dev cluster — Buildlish only stores task DEFINITIONS
 *      and FIRE calls; the worker pool owns the runs.
 *
 * Other modules import { JobsService } from '@buildlish/module-jobs'
 * and register tasks during their own initialize() phase. There's no
 * registration order constraint — a task can be triggered before its
 * defining module loaded, in which case the call surfaces a clear
 * "no task registered" error rather than silently dropping.
 */
export class JobsModule {
  async initialize(): Promise<void> {
    // Touch the service so it logs its mode once at boot.
    JobsService.list()

    // Promote durable-job config out of env vars when SecretsService is up.
    // Best-effort — falls back to env when the vault is unavailable or empty.
    try {
      await JobsService.reconfigureFromSecrets()
    } catch (err) {
      logger.warn('[jobs] reconfigureFromSecrets at init failed', err as Error)
    }

    const health = await JobsService.healthcheck()
    if (health.mode === 'trigger' && !health.ok) {
      logger.warn(`[jobs] Trigger.dev healthcheck failed: ${health.detail}`)
    }
  }

  async generateApis(app: Express): Promise<void> {
    try {
      const { createJobsRouter } = (await import('./routes/jobs.js')) as {
        createJobsRouter: () => unknown
      }
      app.use('/api/jobs', createJobsRouter() as never)
      logger.info('[jobs] router mounted at /api/jobs')
    } catch (err) {
      logger.error('[jobs] router FAILED to mount', err as Error)
    }
  }
}

export * from './services'
export default JobsModule
