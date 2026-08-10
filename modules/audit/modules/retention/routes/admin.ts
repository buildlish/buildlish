/**
 * /api/audit-retention/* — operator surface.
 *
 *   GET  /stats              hot row count + rollup row count + oldest each
 *   POST /sweep              force-run the retention sweep right now
 *   GET  /policies           list policies
 *   POST /policies           create / upsert a policy
 *   DELETE /policies/:id     drop a policy
 *
 * Auth: bearer token + `audit.retention.admin` permission (superuser
 * bypass). Triggering an immediate sweep is gated because it can
 * touch every audit_logs row in the database.
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, logger } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
import { AuditRetentionService } from '../src/service.js'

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

const requireAdmin = (user: any): boolean => {
  const perms = Array.isArray(user?.permissions) ? user.permissions : []
  return perms.includes('*:*') || perms.includes('audit.retention.admin')
}

export function createAuditRetentionRouter(): RouterType {
  const router = Router()

  router.get('/stats', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    try {
      const stats = await AuditRetentionService.stats()
      res.json({ ok: true, data: stats })
    } catch (err: any) { res.status(500).json({ ok: false, error: err?.message }) }
  })

  router.post('/sweep', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs audit.retention.admin' })
    try {
      const result = await AuditRetentionService.sweepAll()
      res.json({ ok: true, data: result })
    } catch (err: any) {
      logger.error('[audit.retention] manual sweep failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/policies', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    try {
      const { AuditRetentionPolicy } = await import('../models/index.js')
      const rows = await AuditRetentionPolicy.findAll({ where: { isActive: true } })
      res.json({ ok: true, data: rows })
    } catch (err: any) { res.status(500).json({ ok: false, error: err?.message }) }
  })

  router.post('/policies', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs audit.retention.admin' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const { AuditRetentionPolicy } = await import('../models/index.js')
      // Upsert by (tenantId, entityType) — that's the unique key.
      const existing: any[] = await AuditRetentionPolicy.findAll({
        where: { tenantId: body.tenantId ?? null, entityType: body.entityType ?? null },
        limit: 1,
      })
      const payload = {
        tenantId: body.tenantId ?? null,
        entityType: body.entityType ?? null,
        hotDays: Number(body.hotDays ?? 90),
        warmDays: Number(body.warmDays ?? 275),
        archive: !!body.archive,
        sampleRowsPerDay: Number(body.sampleRowsPerDay ?? 5),
        isActive: body.isActive !== false,
        notes: body.notes ?? null,
      }
      if (existing.length > 0) {
        await AuditRetentionPolicy.update(existing[0].id, payload)
        return res.json({ ok: true, data: { id: existing[0].id, updated: true } })
      }
      const created: any = await AuditRetentionPolicy.create(payload)
      res.json({ ok: true, data: { id: created?.id, created: true } })
    } catch (err: any) { res.status(400).json({ ok: false, error: err?.message }) }
  })

  router.delete('/policies/:id', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs audit.retention.admin' })
    try {
      const { AuditRetentionPolicy } = await import('../models/index.js')
      await AuditRetentionPolicy.delete(req.params.id!)
      res.json({ ok: true })
    } catch (err: any) { res.status(500).json({ ok: false, error: err?.message }) }
  })

  // ── Archive pipeline ────────────────────────────────────────────
  // Manual triggers for the object-storage exporter. The daily cron
  // runs runOnce() automatically; these let an operator force-flush
  // or pull a partition back for legal-hold response.
  router.post('/archive', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs audit.retention.admin' })
    try {
      const { AuditArchiver } = await import('../src/archiver.js')
      const r = await AuditArchiver.runOnce({
        maxRows: Number((req.body as any)?.maxRows) || undefined,
        prefix: (req.body as any)?.prefix,
      })
      res.json({ ok: true, data: r })
    } catch (err: any) {
      logger.error('[audit.retention] archive failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/restore', async (req: Request, res: Response) => {
    const u = await requireAuth(req, res); if (!u) return
    if (!requireAdmin(u)) return res.status(403).json({ ok: false, error: 'forbidden — needs audit.retention.admin' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.archiveLocation) return res.status(400).json({ ok: false, error: 'archiveLocation required' })
      const { AuditArchiver } = await import('../src/archiver.js')
      const r = await AuditArchiver.restore(String(body.archiveLocation))
      res.json({ ok: true, data: r })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
