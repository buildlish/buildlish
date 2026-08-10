/**
 * /api/quotas/* — operator + tenant-self-service surface.
 *
 *   GET  /plans                          list available plans
 *   GET  /tenants/:id/limits             effective limits for a tenant
 *   GET  /tenants/:id/usage              current usage in active windows
 *   POST /tenants/:id/assign             { planCode, overrides? }
 *   POST /tenants/:id/check              { resource, amount? } — dry-run
 *   POST /tenants/:id/consume            { resource, amount?, metadata? }
 *   POST /tenants/:id/reset              { resource }
 *   POST /tenants/:id/set                { resource, value } — absolute
 *   GET  /me/usage                       same as /tenants/{currentTenant}/usage
 *
 * Auth: bearer token required. Admin endpoints (assign / set / reset)
 * additionally need a `quotas.admin` permission — checked here as a
 * defensive layer since the API router's ACL doesn't know about the
 * /api/quotas custom path.
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { logger, Router } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
import { QuotaService } from '../src/service.js'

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

const requireAdmin = (user: any): boolean => {
  // Superuser bypass + explicit permission.
  const perms = Array.isArray(user?.permissions) ? user.permissions : []
  return perms.includes('*:*') || perms.includes('quotas.admin')
}

export function createQuotasRouter(): RouterType {
  const router = Router()

  router.get('/plans', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { TenantQuotaPlan } = await import('../models/index.js')
      const rows = await TenantQuotaPlan.findAll({ where: { isActive: true }, orderBy: { tier: 'asc' } })
      res.json({ ok: true, data: rows })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/tenants/:id/limits', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const limits = await QuotaService.getLimits(req.params.id!)
      res.json({ ok: true, data: limits })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/tenants/:id/usage', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const usage = await QuotaService.getUsage(req.params.id!, req.query.resource ? String(req.query.resource) : undefined)
      res.json({ ok: true, data: usage })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/me/usage', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    const tenantId = user?.tenantId
    if (!tenantId) return res.status(400).json({ ok: false, error: 'no tenant on session' })
    try {
      const usage = await QuotaService.getUsage(tenantId)
      res.json({ ok: true, data: usage })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/tenants/:id/assign', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    if (!requireAdmin(user)) return res.status(403).json({ ok: false, error: 'forbidden — needs quotas.admin' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const planRef = body.planCode || body.planId
      if (!planRef) return res.status(400).json({ ok: false, error: 'planCode or planId required' })
      await QuotaService.assignPlan(req.params.id!, String(planRef), body.overrides)
      res.json({ ok: true })
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message })
    }
  })

  router.post('/tenants/:id/check', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.resource) return res.status(400).json({ ok: false, error: 'resource required' })
      const result = await QuotaService.check(req.params.id!, String(body.resource), Number(body.amount) || 1)
      res.json({ ok: true, data: result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/tenants/:id/consume', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.resource) return res.status(400).json({ ok: false, error: 'resource required' })
      const result = await QuotaService.consume(req.params.id!, String(body.resource), {
        amount: Number(body.amount) || 1,
        actorUserId: user?.id,
        metadata: body.metadata,
      })
      res.json({ ok: true, data: result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/tenants/:id/reset', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    if (!requireAdmin(user)) return res.status(403).json({ ok: false, error: 'forbidden — needs quotas.admin' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.resource) return res.status(400).json({ ok: false, error: 'resource required' })
      await QuotaService.reset(req.params.id!, String(body.resource))
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/tenants/:id/set', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    if (!requireAdmin(user)) return res.status(403).json({ ok: false, error: 'forbidden — needs quotas.admin' })
    try {
      const body = (req.body ?? {}) as Record<string, any>
      if (!body.resource || typeof body.value !== 'number') return res.status(400).json({ ok: false, error: 'resource and numeric value required' })
      await QuotaService.set(req.params.id!, String(body.resource), Number(body.value))
      res.json({ ok: true })
    } catch (err: any) {
      logger.error('[quotas.set] failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
