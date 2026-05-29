import { Router } from 'express'
import { JobsService } from '../services/JobsService'

/**
 * /api/jobs — admin-facing inspection + Trigger.dev callback.
 *
 *   GET  /api/jobs/tasks       list registered task definitions
 *   GET  /api/jobs/health      remote reachability + mode
 *   GET  /api/jobs/runs/:taskId recent QueueJob rows for one task
 *   POST /api/jobs/trigger     fire a task by id (admin UI)
 *   POST /api/jobs/callback    Trigger.dev worker reports completion
 *
 * The callback endpoint is the bridge that keeps QueueJob rows in
 * sync with Trigger.dev's view of the world. Worker code calls it
 * after each run finishes; we update the canonical row so the existing
 * Queue admin UI shows the truth without knowing Trigger.dev exists.
 *
 * Schedules are read directly from `cron_jobs` (the existing
 * modules/cron admin UI covers them) — no GET /schedules here.
 */
export function createJobsRouter(): Router {
  const r = Router()

  r.get('/tasks', (_req, res) => {
    res.json({ tasks: JobsService.list() })
  })

  r.get('/health', async (_req, res) => {
    res.json(await JobsService.healthcheck())
  })

  r.get('/runs/:taskId', async (req, res) => {
    const limit = Math.min(parseInt(String(req.query.limit ?? '20'), 10) || 20, 200)
    try {
      const runs = await JobsService.listRuns(req.params.taskId, limit)
      res.json({ runs })
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  r.post('/trigger', async (req, res) => {
    const { taskId, payload, options } = (req.body ?? {}) as {
      taskId?: string
      payload?: unknown
      options?: {
        idempotencyKey?: string
        delaySeconds?: number
        tags?: string[]
        priority?: number
        reference?: { model: string; id: string }
      }
    }
    if (!taskId) {
      res.status(400).json({ error: 'taskId is required' })
      return
    }
    try {
      const out = await JobsService.trigger(taskId, payload, options)
      res.json(out)
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  r.post('/callback', async (req, res) => {
    const { runId, status, result, error, durationMs } = (req.body ?? {}) as {
      runId?: string
      status?: 'completed' | 'failed'
      result?: unknown
      error?: string
      durationMs?: number
    }
    if (!runId || (status !== 'completed' && status !== 'failed')) {
      res.status(400).json({ error: 'runId + status ∈ {completed, failed} required' })
      return
    }
    try {
      await JobsService._completeRun(runId, { status, result, error, durationMs })
      res.json({ ok: true })
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  return r
}
