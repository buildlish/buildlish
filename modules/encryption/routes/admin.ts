/**
 * /api/encryption/* — operator surface.
 *
 *   POST /tenants/:id/rotate         create a new active key version (admin)
 *   GET  /tenants/:id/keys           list key versions + statuses (no plaintext)
 *   POST /test                       {plaintext} → ciphertext (uses caller's tenant)
 *
 * Auth: bearer + `encryption.admin` permission. The /test endpoint
 * exists so an admin can sanity-check the encrypt/decrypt cycle from
 * the gateway without writing a script.
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { logger, ModelRegistry, Router } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
import { FieldEncryption } from '../src/service.js'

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

const requireAdmin = (user: any) => {
  const perms = Array.isArray(user?.permissions) ? user.permissions : []
  return perms.includes('*:*') || perms.includes('encryption.admin')
}

export function createEncryptionRouter(): RouterType {
  const router = Router()

  router.post('/tenants/:id/rotate', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs encryption.admin' })
    try {
      const r = await FieldEncryption.rotate(req.params.id!, { notes: (req.body as any)?.notes })
      res.json({ ok: true, data: r })
    } catch (err: any) {
      logger.error('[encryption] rotate failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/tenants/:id/keys', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs encryption.admin' })
    try {
      const M = ModelRegistry.getAllModels().get('tenant_encryption_keys')
      if (!M) return res.status(503).json({ ok: false, error: 'model unavailable' })
      const rows: any[] = await M.findAll({ where: { tenantId: req.params.id! }, orderBy: { version: 'desc' } })
      // Strip wrappedDek from the response — secret-by-name even though
      // it's already encrypted. Defense in depth.
      res.json({ ok: true, data: rows.map((r) => ({ ...r, wrappedDek: undefined })) })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/test', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!u.tenantId) return res.status(400).json({ ok: false, error: 'no tenant on session' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const plaintext = String(body.plaintext ?? '')
      const enc = await FieldEncryption.encrypt(u.tenantId, plaintext)
      const dec = await FieldEncryption.decrypt(u.tenantId, enc)
      const hash = await FieldEncryption.hashForSearch(u.tenantId, plaintext)
      res.json({ ok: true, data: { ciphertext: enc, roundtripPlain: dec, searchHash: hash } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
