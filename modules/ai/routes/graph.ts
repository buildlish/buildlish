import type { Request, Response, Router as RouterType } from '@buildlish/core'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Router } = require('express') as { Router: () => RouterType }
import { MemoryGraph } from '../services/MemoryGraph'

/**
 * Read-only graph endpoint for the memory viewer.
 *
 *   GET /api/ai/graph
 *     ?focalKind=memory|record|tag|agent
 *     &focalRef=<id or composite>
 *     &hops=1..3 (default 1)
 *     &relations=mentions,derived_from,...   (comma-separated, optional)
 *     &maxNodes=1..500 (default 100)
 *
 * Returns the sub-graph in the same { focal, nodes[], edges[] } shape
 * MemoryGraph.around() yields, ready for any visual renderer (Obsidian
 * local-graph style or otherwise) to consume.
 */
export function createGraphRouter(): RouterType {
  const router = Router()

  router.get('/graph', async (req: Request, res: Response) => {
    try {
      const focalKind = String(req.query.focalKind || '').trim() as
        'memory' | 'record' | 'tag' | 'agent'
      const focalRef = String(req.query.focalRef || '').trim()
      if (!focalKind || !focalRef) {
        return res.status(400).json({ ok: false, error: 'focalKind and focalRef are required' })
      }
      if (!['memory', 'record', 'tag', 'agent'].includes(focalKind)) {
        return res.status(400).json({ ok: false, error: 'invalid focalKind' })
      }
      const hops = Math.max(1, Math.min(3, Number(req.query.hops) || 1))
      const maxNodes = Math.max(1, Math.min(500, Number(req.query.maxNodes) || 100))
      const relationsRaw = req.query.relations
      const relations = typeof relationsRaw === 'string' && relationsRaw.length > 0
        ? relationsRaw.split(',').map(s => s.trim()).filter(Boolean)
        : undefined

      const focal = MemoryGraph.keyFor(focalKind, focalRef)
      const graph = await MemoryGraph.around(focal, hops, { relations, maxNodes })
      return res.json({ ok: true, data: graph })
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || String(e) })
    }
  })

  return router
}
