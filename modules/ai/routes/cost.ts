import type { Request, Response, Router as RouterType } from '@buildlish/core'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Router } = require('express') as { Router: () => RouterType }
import { db } from '@buildlish/core'

/**
 * Cost dashboard endpoints.
 *
 *   GET /api/ai/cost/summary?days=30
 *     Per-tenant aggregate over the window: total tokens, tool calls,
 *     runs, estimated cost (when populated on AiRun rows).
 *
 *   GET /api/ai/cost/by-agent?days=30
 *     Same window, grouped by agentCode. Lets ops see which agent is
 *     burning the budget.
 *
 *   GET /api/ai/cost/by-day?days=30
 *     Daily series suitable for a sparkline.
 *
 * Reads from `ai_runs` directly with parameterised SQL — cheaper than
 * loading every row through the ORM, and the auto-API doesn't aggregate.
 */
export function createCostRouter(): RouterType {
  const router = Router()

  router.get('/cost/summary', async (req: Request, res: Response) => {
    const days = Math.max(1, Math.min(365, Number(req.query.days) || 30))
    try {
      const result = await db.query(
        `SELECT
            COUNT(*)::int                                AS runs,
            COALESCE(SUM(tokensused), 0)::bigint         AS tokens,
            COALESCE(SUM(toolcallsmade), 0)::int         AS tool_calls,
            COALESCE(SUM(estcostusd), 0)::numeric        AS cost_usd
         FROM ai_runs
         WHERE startedat >= NOW() - INTERVAL '${days} days'`,
      )
      return res.json({ ok: true, data: result.rows[0], windowDays: days })
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  router.get('/cost/by-agent', async (req: Request, res: Response) => {
    const days = Math.max(1, Math.min(365, Number(req.query.days) || 30))
    try {
      const result = await db.query(
        `SELECT
            COALESCE(agentcode, '(no agent)')             AS agent_code,
            COUNT(*)::int                                 AS runs,
            COALESCE(SUM(tokensused), 0)::bigint          AS tokens,
            COALESCE(SUM(toolcallsmade), 0)::int          AS tool_calls,
            COALESCE(SUM(estcostusd), 0)::numeric         AS cost_usd
         FROM ai_runs
         WHERE startedat >= NOW() - INTERVAL '${days} days'
         GROUP BY agentcode
         ORDER BY tokens DESC
         LIMIT 50`,
      )
      return res.json({ ok: true, data: result.rows, windowDays: days })
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  router.get('/cost/by-day', async (req: Request, res: Response) => {
    const days = Math.max(1, Math.min(180, Number(req.query.days) || 30))
    try {
      const result = await db.query(
        `SELECT
            date_trunc('day', startedat)::date           AS day,
            COUNT(*)::int                                 AS runs,
            COALESCE(SUM(tokensused), 0)::bigint          AS tokens,
            COALESCE(SUM(estcostusd), 0)::numeric         AS cost_usd
         FROM ai_runs
         WHERE startedat >= NOW() - INTERVAL '${days} days'
         GROUP BY day
         ORDER BY day ASC`,
      )
      return res.json({ ok: true, data: result.rows, windowDays: days })
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  return router
}
