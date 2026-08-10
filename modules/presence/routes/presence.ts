/**
 * /api/presence/* — REST mirror of the WebSocket surface.
 *
 *   GET  /:model/:id                  current room snapshot (members + field locks)
 *   POST /:model/:id/locks            { fieldName, ttlSec? } take a soft lock without WS
 *   DELETE /:model/:id/locks/:field   release a lock
 *
 * Why REST when WS exists:
 *   • SSR / Next.js server components can't open a WS, but still
 *     want to render "3 people viewing" on a list row.
 *   • CLI / scripts / external integrations need a non-WS path.
 *   • A WS-disconnected client (offline tab) can poll briefly to
 *     recover state before reconnecting.
 *
 * Reads merge the live in-memory state with the DB field-lock rows,
 * so cross-pod presence is visible even before the Redis WS adapter
 * lands.
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, logger } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
import { PresenceService } from '../src/service.js'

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

export function createPresenceRouter(): RouterType {
  const router = Router()

  router.get('/:model/:id', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    const tenantId = u?.tenantId
    if (!tenantId) return res.status(400).json({ ok: false, error: 'no tenant on session' })
    try {
      const snap = await PresenceService.snapshotWithDb(tenantId, req.params.model!, req.params.id!)
      res.json({ ok: true, data: snap })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // REST path for grabbing a lock without WS — typically used by
  // external editors (CLI, scripts). Real-time editors should use WS
  // so the lock auto-releases on disconnect.
  router.post('/:model/:id/locks', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    const tenantId = u?.tenantId
    if (!tenantId) return res.status(400).json({ ok: false, error: 'no tenant on session' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.fieldName) return res.status(400).json({ ok: false, error: 'fieldName required' })
      const ttlSec = Math.max(5, Math.min(Number(body.ttlSec) || 60, 300))
      const { ModelRegistry } = await import('@buildlish/core')
      const FL = ModelRegistry.getAllModels().get('presence_field_locks')
      if (!FL) return res.status(503).json({ ok: false, error: 'presence model unavailable' })
      const expiresAt = new Date(Date.now() + ttlSec * 1000).toISOString()
      const existing: any[] = await FL.findAll({
        where: { model: req.params.model, recordId: req.params.id, fieldName: String(body.fieldName), userId: u.id },
        limit: 1,
      })
      const payload = {
        model: req.params.model!,
        recordId: req.params.id!,
        fieldName: String(body.fieldName),
        userId: u.id,
        userDisplay: u.displayName || u.username || null,
        userAvatar: u.avatar || null,
        expiresAt,
      }
      let id: string
      if (existing.length > 0) { await FL.update(existing[0].id, payload); id = existing[0].id }
      else { const r: any = await FL.create(payload); id = r?.id }
      res.json({ ok: true, data: { id, expiresAt } })
    } catch (err: any) {
      logger.error('[presence.locks] take failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.delete('/:model/:id/locks/:field', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const FL = ModelRegistry.getAllModels().get('presence_field_locks')
      if (!FL) return res.status(503).json({ ok: false, error: 'presence model unavailable' })
      const existing: any[] = await FL.findAll({
        where: { model: req.params.model, recordId: req.params.id, fieldName: req.params.field, userId: u.id },
        limit: 1,
      })
      if (existing.length > 0) await FL.delete(existing[0].id)
      res.json({ ok: true, data: { released: existing.length } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
