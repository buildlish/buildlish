/**
 * /api/queue/* — operator + service surface that complements the
 * generic /api/v1/queue_jobs CRUD.
 *
 *   GET  /stats                       counts by status, worker load
 *   GET  /dlq                         dead-letter queue listing
 *   POST /dlq/:id/requeue             reset attempts + push back to pending
 *   POST /dlq/purge?olderThanDays=N   bulk-delete dead jobs past TTL
 *   POST /enqueue                     programmatic enqueue (with full
 *                                     idempotency + dependsOn surface)
 *
 * The generic CRUD already supports search/sort/pagination on the
 * queue_jobs table. These endpoints exist because:
 *   • DLQ inspection wants stable shape + filters, not raw rows
 *   • requeue is conceptually different from `update(status:'pending')`
 *     because it must also clear nextAttemptAt / startedAt / error
 *   • purge needs server-side wall-clock comparison
 *   • enqueue from external callers needs validation of the
 *     dependsOn / idempotency contract
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, logger } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'

const verifyUser = async (req: Request): Promise<any | null> => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  try {
    return await AuthService.verifyToken(token)
  } catch {
    return null
  }
}

const requireAuth = async (req: Request, res: Response): Promise<any | null> => {
  const user = await verifyUser(req)
  if (!user) {
    res.status(401).json({ ok: false, error: 'unauthorized' })
    return null
  }
  return user
}

export function createQueueAdminRouter(): RouterType {
  const router = Router()

  // ── Stats ───────────────────────────────────────────────────────
  router.get('/stats', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { QueueProcessor } = await import('../src/QueueProcessor.js')
      const stats = await QueueProcessor.getStats()
      res.json({ ok: true, data: stats })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── DLQ listing ─────────────────────────────────────────────────
  // Returns dead-letter jobs newest-first with their attempt history
  // pre-flattened. Filters: queue, module, before (ISO date).
  router.get('/dlq', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { db } = await import('@buildlish/core/database')
      const filters: string[] = [`status = 'dead'`]
      const params: any[] = []
      if (req.query.queue) {
        params.push(String(req.query.queue))
        filters.push(`queue = $${params.length}`)
      }
      if (req.query.module) {
        params.push(String(req.query.module))
        filters.push(`module = $${params.length}`)
      }
      if (req.query.before) {
        params.push(String(req.query.before))
        filters.push(`created_at <= $${params.length}`)
      }
      const limit = Math.min(Number(req.query.limit) || 100, 500)
      params.push(limit)
      const where = filters.join(' AND ')
      const sql = `
        SELECT id, name, queue, jobtype AS "jobType", attempts, maxattempts AS "maxAttempts",
               error, attempthistory AS "attemptHistory", referencemodel AS "referenceModel",
               referenceid AS "referenceId", module, created_at AS "createdAt",
               completedat AS "completedAt"
        FROM queue_jobs
        WHERE ${where}
        ORDER BY completedat DESC NULLS LAST
        LIMIT $${params.length}`
      const rows = (await db.query(sql, params)).rows
      res.json({ ok: true, data: rows, count: rows.length })
    } catch (err: any) {
      logger.error('[queue.dlq] list failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Requeue one dead job ────────────────────────────────────────
  // Resets attempts and clears the retry-control fields so the
  // picker treats it as freshly pending. attemptHistory is wiped so
  // a successful re-run won't inherit the failed-run trail.
  router.post('/dlq/:id/requeue', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { db } = await import('@buildlish/core/database')
      const r = await db.execute(
        `UPDATE queue_jobs
            SET status='pending',
                attempts=0,
                error=NULL,
                attempthistory=NULL,
                startedat=NULL,
                completedat=NULL,
                workerid=NULL,
                duration=NULL,
                nextattemptat=NULL
          WHERE id=$1 AND status IN ('dead','failed','cancelled')`,
        [req.params.id!],
      )
      const affected = (r as any)?.rowCount ?? 0
      if (affected === 0) return res.status(404).json({ ok: false, error: 'job not in a requeueable state' })
      res.json({ ok: true, data: { requeued: 1 } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Bulk purge ──────────────────────────────────────────────────
  // Delete dead jobs older than `olderThanDays` (default 30). Hard
  // delete — queue_jobs has audit: false so there's no soft-delete
  // path to relax.
  router.post('/dlq/purge', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { db } = await import('@buildlish/core/database')
      const days = Math.max(Number((req.query.olderThanDays ?? (req.body as any)?.olderThanDays) || 30), 1)
      const r = await db.execute(
        `DELETE FROM queue_jobs
          WHERE status='dead'
            AND completedat IS NOT NULL
            AND completedat <= NOW() - ($1 || ' days')::interval`,
        [String(days)],
      )
      const purged = (r as any)?.rowCount ?? 0
      res.json({ ok: true, data: { purged, olderThanDays: days } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Programmatic enqueue ────────────────────────────────────────
  // Surfaces the full enqueue contract (idempotency, dependsOn,
  // timeoutMs, backoff strategy) to external callers. The generic
  // POST /api/v1/queue_jobs path technically works too but doesn't
  // run the idempotency dedup or the dependsOn → 'blocked' flip.
  router.post('/enqueue', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.name || !body.jobType) {
        return res.status(400).json({ ok: false, error: 'name and jobType are required' })
      }
      const { QueueProcessor } = await import('../src/QueueProcessor.js')
      const job = await QueueProcessor.enqueue({
        name: String(body.name),
        jobType: String(body.jobType),
        payload: body.payload ?? {},
        queue: body.queue,
        priority: body.priority,
        maxAttempts: body.maxAttempts,
        retryDelay: body.retryDelay,
        backoffStrategy: body.backoffStrategy,
        backoffJitter: body.backoffJitter,
        timeoutMs: body.timeoutMs,
        scheduledAt: body.scheduledAt,
        idempotencyKey: body.idempotencyKey,
        idempotencyWindowSec: body.idempotencyWindowSec,
        dependsOn: body.dependsOn,
        targetModel: body.targetModel,
        targetAction: body.targetAction,
        module: body.module,
        referenceModel: body.referenceModel,
        referenceId: body.referenceId,
      })
      res.json({ ok: true, data: { id: (job as any)?.id, deduped: !!body.idempotencyKey && !!(job as any)?.created_at } })
    } catch (err: any) {
      logger.error('[queue.enqueue] failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
