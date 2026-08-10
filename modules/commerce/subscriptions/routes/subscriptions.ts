import type { Request, Response, RouterType } from '@buildlish/core'

import { SubscriptionEngine } from '../services/SubscriptionEngine'
import { Router } from "@buildlish/core";

/**
 *   POST /api/commerce/subscriptions               { planCode, customerId, ... }
 *   POST /api/commerce/subscriptions/:id/cancel    { reason? }
 *   POST /api/commerce/subscriptions/:id/pause
 *   POST /api/commerce/subscriptions/:id/resume
 *   POST /api/commerce/subscriptions/tick          cron entry (returns counts)
 */
export function createSubscriptionsRouter(): RouterType {
  const router = Router()

  router.post('/subscriptions', async (req: Request, res: Response) => {
    try {
      const sub = await SubscriptionEngine.subscribe({
        planCode: String(req.body?.planCode || ''),
        customerId: String(req.body?.customerId || ''),
        channelCode: req.body?.channelCode,
        regionId: req.body?.regionId,
        paymentProviderCode: req.body?.paymentProviderCode,
        paymentMethodReference: req.body?.paymentMethodReference,
        shippingAddressId: req.body?.shippingAddressId,
      })
      res.json({ ok: true, subscription: sub })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/subscriptions/:id/cancel', async (req: Request, res: Response) => {
    try {
      const sub = await SubscriptionEngine.cancel({ subscriptionId: req.params.id, reason: req.body?.reason })
      res.json({ ok: true, subscription: sub })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/subscriptions/:id/pause', async (req: Request, res: Response) => {
    try {
      const sub = await SubscriptionEngine.pause({ subscriptionId: req.params.id })
      res.json({ ok: true, subscription: sub })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/subscriptions/:id/resume', async (req: Request, res: Response) => {
    try {
      const sub = await SubscriptionEngine.resume({ subscriptionId: req.params.id })
      res.json({ ok: true, subscription: sub })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/subscriptions/tick', async (req: Request, res: Response) => {
    const result = await SubscriptionEngine.tick({ limit: Number(req.body?.limit) || 200 })
    res.json({ ok: true, ...result })
  })

  return router
}
