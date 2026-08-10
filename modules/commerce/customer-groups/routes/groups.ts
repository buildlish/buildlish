import type { Request, Response, RouterType } from '@buildlish/core'

import { CustomerGroup } from '../models/CustomerGroup.model'
import { CustomerGroupMembership } from '../models/CustomerGroupMembership.model'
import { CustomerGroupResolver } from '../services/CustomerGroupResolver'
import { Router } from "@buildlish/core";

/**
 *   GET    /api/commerce/customer-groups                  list
 *   POST   /api/commerce/customer-groups/:id/members      add
 *   DELETE /api/commerce/customer-groups/:id/members/:cid remove
 *   GET    /api/commerce/customers/:id/group              resolve active group
 */
export function createCustomerGroupsRouter(): RouterType {
  const router = Router()

  router.get('/customer-groups', async (_req: Request, res: Response) => {
    const rows: any[] = await (CustomerGroup as any).findAll({
      where: { isActive: true }, limit: 200,
    } as any).catch(() => [])
    rows.sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0))
    res.json(rows)
  })

  router.post('/customer-groups/:id/members', async (req: Request, res: Response) => {
    try {
      const customerId = String(req.body?.customerId || '')
      if (!customerId) return res.status(400).json({ ok: false, error: 'customerId required' })
      const existing: any[] = await (CustomerGroupMembership as any).findAll({
        where: { customerId, groupId: req.params.id }, limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        return res.json({ ok: true, membership: existing[0], created: false })
      }
      const m: any = await (CustomerGroupMembership as any).create({
        customerId,
        groupId: req.params.id,
        joinedAt: new Date().toISOString(),
        acceptedAt: req.body?.accepted ? new Date().toISOString() : null,
        expiresAt: req.body?.expiresAt,
      })
      res.json({ ok: true, membership: m, created: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/customer-groups/:id/members/:cid', async (req: Request, res: Response) => {
    const rows: any[] = await (CustomerGroupMembership as any).findAll({
      where: { customerId: req.params.cid, groupId: req.params.id }, limit: 1,
    } as any).catch(() => [])
    for (const r of rows) await (CustomerGroupMembership as any).delete(r.id).catch(() => null)
    res.json({ ok: true })
  })

  router.get('/customers/:id/group', async (req: Request, res: Response) => {
    const group = await CustomerGroupResolver.resolveForCustomer(req.params.id)
    res.json({ group })
  })

  return router
}
