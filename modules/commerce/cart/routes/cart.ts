import type { Request, Response, RouterType } from '@buildlish/core'

import { Cart } from '../models/Cart.model'
import { CartLine } from '../models/CartLine.model'
import { CartAddress } from '../models/CartAddress.model'
import { CartEngine } from '../services/CartEngine'
import { Router } from "@buildlish/core";

/**
 * Admin-side cart routes — for the merchant inspecting / acting
 * on shopper carts. The PUBLIC equivalent lives at /store/cart/*
 * (mounted by the storefront module). Both delegate to the same
 * CartEngine so behaviour stays in lockstep.
 */
export function createCartRouter(): RouterType {
  const router = Router()

  router.get('/carts/:id', async (req: Request, res: Response) => {
    const cart: any = await (Cart as any).findById(req.params.id).catch(() => null)
    if (!cart) return res.status(404).json({ ok: false, error: 'Not found' })
    const lines: any[] = await (CartLine as any).findAll({ where: { cartId: cart.id }, limit: 200 } as any).catch(() => [])
    const addresses: any[] = await (CartAddress as any).findAll({ where: { cartId: cart.id }, limit: 5 } as any).catch(() => [])
    res.json({ cart, lines, addresses })
  })

  router.post('/carts', async (req: Request, res: Response) => {
    try {
      const cart = await CartEngine.resolveOrCreate(req.body ?? {})
      res.json({ ok: true, cart })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.post('/carts/:id/lines', async (req: Request, res: Response) => {
    try {
      const line = await CartEngine.addLine({
        cartId: req.params.id,
        productId: req.body?.productId,
        qty: req.body?.qty,
      })
      res.json({ ok: true, line })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.patch('/carts/lines/:id', async (req: Request, res: Response) => {
    try {
      const line = await CartEngine.updateLineQty({ lineId: req.params.id, qty: Number(req.body?.qty ?? 0) })
      res.json({ ok: true, line })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/carts/lines/:id', async (req: Request, res: Response) => {
    try {
      await CartEngine.removeLine({ lineId: req.params.id })
      res.json({ ok: true })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/carts/:id/address', async (req: Request, res: Response) => {
    try {
      const address = await CartEngine.setAddress({
        cartId: req.params.id,
        kind: req.body?.kind,
        address: req.body?.address,
      })
      res.json({ ok: true, address })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/carts/:id/checkout', async (req: Request, res: Response) => {
    try {
      const cart = await CartEngine.startCheckout(req.params.id)
      res.json({ ok: true, cart })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/carts/:id/convert', async (req: Request, res: Response) => {
    try {
      const result = await CartEngine.convertToOrder(req.params.id, {
        paymentProviderCode: req.body?.paymentProviderCode,
        paidAmount: req.body?.paidAmount,
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/carts/sweep-abandoned', async (req: Request, res: Response) => {
    const n = await CartEngine.sweepAbandoned({ staleMinutes: Number(req.body?.staleMinutes ?? 60 * 24) })
    res.json({ ok: true, abandoned: n })
  })

  return router
}
