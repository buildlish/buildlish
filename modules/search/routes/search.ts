/**
 * /api/search/* — query + admin surface.
 *
 *   POST /                            run a search; body = SearchQuery
 *   GET  /models                      list models that have registered a SearchableSpec
 *   POST /reindex/:model              rebuild the index for one model (admin)
 *   POST /reindex/:model/:id          reindex a single record (admin / debug)
 *
 * Auth: bearer token required everywhere. TenantContext from the JWT
 * scopes the search rows automatically via the SearchIndex model's
 * multiTenant=true flag; the engine also re-applies the column filter
 * defensively (see engine.ts header).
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

export function createSearchRouter(): RouterType {
  const router = Router()

  router.post('/', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const { search } = await import('../src/engine.js')
      const hits = await search(
        {
          q: String(body.q || ''),
          models: Array.isArray(body.models) ? body.models : undefined,
          facets: body.facets || undefined,
          mode: body.mode,
          limit: body.limit,
          offset: body.offset,
        },
        { tenantId: user?.tenantId ?? null },
      )
      res.json({ ok: true, data: hits, count: hits.length })
    } catch (err: any) {
      logger.error('[search] query failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/models', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { listSearchableModels } = await import('../src/registry.js')
      res.json({ ok: true, data: listSearchableModels() })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/reindex/:model', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { reindexBulk } = await import('../src/indexer.js')
      const result = await reindexBulk(req.params.model!)
      res.json({ ok: true, data: result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/reindex/:model/:id', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { reindex } = await import('../src/indexer.js')
      const wrote = await reindex(req.params.model!, req.params.id!)
      res.json({ ok: true, data: { wrote } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
