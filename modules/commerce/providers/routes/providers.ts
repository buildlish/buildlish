import type { Request, Response, RouterType } from '@buildlish/core'

import { PaymentEngine } from '../services/PaymentEngine'
import { PaymentProviderRegistry } from '../registry/PaymentProviderRegistry'
import { ShippingProviderRegistry } from '../registry/ShippingProviderRegistry'
import { TaxProviderRegistry } from '../registry/TaxProviderRegistry'
import { Router } from "@buildlish/core";

/**
 *   GET  /api/commerce/providers/payment                  list registered + supports
 *   GET  /api/commerce/providers/shipping
 *   GET  /api/commerce/providers/tax
 *
 *   POST /api/commerce/payment/sessions                   { cartId, providerCode } → init
 *   POST /api/commerce/payment/sessions/:id/capture
 *   POST /api/commerce/payment/sessions/:id/refund        { amount, reason? }
 *
 *   POST /api/commerce/payment/webhooks/:providerCode     async provider callbacks
 */
export function createProvidersRouter(): RouterType {
  const router = Router()

  router.get('/providers/payment', (_req: Request, res: Response) => {
    res.json(PaymentProviderRegistry.all().map((p) => ({
      code: p.code, displayName: p.displayName, supports: p.supports, icon: p.icon,
    })))
  })

  router.get('/providers/shipping', (_req: Request, res: Response) => {
    res.json(ShippingProviderRegistry.all().map((p) => ({
      code: p.code, displayName: p.displayName, countries: p.countries,
    })))
  })

  router.get('/providers/tax', (_req: Request, res: Response) => {
    res.json(TaxProviderRegistry.all().map((p) => ({
      code: p.code, displayName: p.displayName, countries: p.countries,
    })))
  })

  router.post('/payment/sessions', async (req: Request, res: Response) => {
    try {
      const session = await PaymentEngine.initSession({
        cartId: String(req.body?.cartId || ''),
        providerCode: String(req.body?.providerCode || ''),
      })
      res.json({ ok: true, session })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.post('/payment/sessions/:id/capture', async (req: Request, res: Response) => {
    try {
      const session = await PaymentEngine.capture({ sessionId: req.params.id })
      res.json({ ok: true, session })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/payment/sessions/:id/refund', async (req: Request, res: Response) => {
    try {
      const refund = await PaymentEngine.refund({
        sessionId: req.params.id,
        amount: Number(req.body?.amount ?? 0),
        reason: req.body?.reason,
      })
      res.json({ ok: true, refund })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  // Webhook routes don't require auth — providers post directly.
  // Signature verification happens INSIDE the provider's
  // verifyWebhook implementation.
  router.post('/payment/webhooks/:providerCode', async (req: Request, res: Response) => {
    try {
      await PaymentEngine.handleWebhook({ providerCode: req.params.providerCode, req })
      res.status(200).json({ ok: true })
    } catch {
      // Always 200 to avoid retry storms from poisoned payloads.
      res.status(200).json({ ok: false })
    }
  })

  return router
}
