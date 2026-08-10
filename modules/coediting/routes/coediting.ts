/**
 * /api/coediting/* — REST mirror for non-WS callers (SSR, CLI, integrations).
 *
 *   GET  /:model/:id/:field        load current state
 *   POST /:model/:id/:field/op     submit an op (server fans out via WS room)
 *   POST /:model/:id/:field/compact  fold pending updates into snapshot (admin)
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, logger, websocketService } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
import { CoeditService } from '../src/service.js'

const verifyUser = async (req: Request): Promise<any | null> => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  try {
    return await AuthService.verifyToken(token)
  } catch { return null }
}

const requireAuth = async (req: Request, res: Response): Promise<any | null> => {
  const u = await verifyUser(req)
  if (!u) { res.status(401).json({ ok: false, error: 'unauthorized' }); return null }
  return u
}

export function createCoeditingRouter(): RouterType {
  const router = Router()

  router.get('/:model/:id/:field', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    try {
      const state = await CoeditService.load(req.params.model!, req.params.id!, req.params.field!)
      res.json({ ok: true, data: state })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/:model/:id/:field/op', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const result = await CoeditService.submit(req.params.model!, req.params.id!, req.params.field!, {
        payload: body.payload,
        clientClock: typeof body.clientClock === 'number' ? body.clientClock : undefined,
        userId: u.id,
      })
      // Fan out to WS subscribers if any.
      const io = websocketService.getIO()
      if (io && u.tenantId) {
        const room = `coedit:${u.tenantId}::${req.params.model}::${req.params.id}::${req.params.field}`
        io.to(room).emit('coedit:op', {
          model: req.params.model, recordId: req.params.id, fieldName: req.params.field,
          revision: result.revision, payload: body.payload, snapshot: result.snapshot,
          userId: u.id, originSocketId: null,
        })
      }
      res.json({ ok: true, data: result })
    } catch (err: any) {
      logger.error('[coediting] op failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/:model/:id/:field/compact', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    try {
      const state = await CoeditService.load(req.params.model!, req.params.id!, req.params.field!)
      if (!state) return res.status(404).json({ ok: false, error: 'doc not found' })
      const r = await CoeditService.compact(state.docId, Number((req.body as any)?.threshold) || 200)
      res.json({ ok: true, data: r })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
