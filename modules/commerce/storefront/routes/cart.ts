import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry } from '@buildlish/core'

import { CartEngine } from '@buildlish/module-commerce-cart'
import { PromotionEngine } from '@buildlish/module-commerce-promotions'
import { storefrontGate } from '../middleware/storefrontGate'
import type { StorefrontRequest } from '../middleware/storefrontGate'

/**
 * Public cart endpoints. The session-token cookie ('cart_token')
 * is the cart key for anonymous shoppers; logged-in customers
 * can pass `cartId` directly.
 *
 *   POST   /store/carts                       create + return token + cart
 *   GET    /store/carts                       resolve via cookie → cart
 *   POST   /store/carts/lines                 add line
 *   PATCH  /store/carts/lines/:lineId         update qty
 *   DELETE /store/carts/lines/:lineId         remove
 *   POST   /store/carts/address               set shipping / billing
 *   POST   /store/carts/promotions            { code }
 *   DELETE /store/carts/promotions/:code      remove promo
 *   POST   /store/carts/checkout              start checkout
 *   POST   /store/carts/complete              after payment captured
 */
export function createStorefrontCartRouter(): RouterType {
  const router = Router()
  router.use(storefrontGate as any)

  router.post('/carts', async (req: StorefrontRequest, res: Response) => {
    try {
      const cart = await CartEngine.resolveOrCreate({
        channelCode: req.salesChannel?.code,
        regionCode: req.body?.regionCode,
        sessionToken: req.body?.sessionToken,
      })
      setCartCookie(res, cart.sessionToken)
      res.json({ ok: true, cart })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/carts', async (req: StorefrontRequest, res: Response) => {
    const token = req.cookies?.cart_token || req.headers['x-cart-token']
    if (!token) return res.json({ cart: null })
    const cart = await CartEngine.resolveOrCreate({
      sessionToken: String(token),
      channelCode: req.salesChannel?.code,
    }).catch(() => null)
    if (!cart) return res.json({ cart: null })
    const CartLine: any = ModelRegistry.get('commerce_cart_lines')
    const lines: any[] = await CartLine.findAll({ where: { cartId: cart.id }, limit: 200 }).catch(() => [])
    res.json({ cart, lines })
  })

  router.post('/carts/lines', async (req: StorefrontRequest, res: Response) => {
    try {
      const cart = await resolveCart(req)
      if (!cart) return res.status(400).json({ ok: false, error: 'No cart' })
      const line = await CartEngine.addLine({
        cartId: cart.id,
        productId: req.body?.productId,
        qty: req.body?.qty,
      })
      setCartCookie(res, cart.sessionToken)
      res.json({ ok: true, line })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.patch('/carts/lines/:lineId', async (req: StorefrontRequest, res: Response) => {
    try {
      const line = await CartEngine.updateLineQty({ lineId: req.params.lineId, qty: Number(req.body?.qty ?? 0) })
      res.json({ ok: true, line })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/carts/lines/:lineId', async (req: StorefrontRequest, res: Response) => {
    await CartEngine.removeLine({ lineId: req.params.lineId })
    res.json({ ok: true })
  })

  router.post('/carts/address', async (req: StorefrontRequest, res: Response) => {
    const cart = await resolveCart(req)
    if (!cart) return res.status(400).json({ ok: false, error: 'No cart' })
    const address = await CartEngine.setAddress({
      cartId: cart.id,
      kind: req.body?.kind,
      address: req.body?.address,
    })
    res.json({ ok: true, address })
  })

  router.post('/carts/promotions', async (req: StorefrontRequest, res: Response) => {
    const cart = await resolveCart(req)
    if (!cart) return res.status(400).json({ ok: false, error: 'No cart' })
    const result = await PromotionEngine.applyToCart({
      cartId: cart.id,
      code: String(req.body?.code || ''),
    })
    res.status(result.ok ? 200 : 400).json(result)
  })

  router.delete('/carts/promotions/:code', async (req: StorefrontRequest, res: Response) => {
    const cart = await resolveCart(req)
    if (!cart) return res.status(400).json({ ok: false, error: 'No cart' })
    const result = await PromotionEngine.removeFromCart({ cartId: cart.id, code: req.params.code })
    res.json(result)
  })

  router.post('/carts/checkout', async (req: StorefrontRequest, res: Response) => {
    const cart = await resolveCart(req)
    if (!cart) return res.status(400).json({ ok: false, error: 'No cart' })
    try {
      const updated = await CartEngine.startCheckout(cart.id)
      res.json({ ok: true, cart: updated })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/carts/complete', async (req: StorefrontRequest, res: Response) => {
    const cart = await resolveCart(req)
    if (!cart) return res.status(400).json({ ok: false, error: 'No cart' })
    try {
      const result = await CartEngine.convertToOrder(cart.id, {
        paymentProviderCode: req.body?.paymentProviderCode,
        paidAmount: req.body?.paidAmount,
      })
      // Clear the cart cookie on success so the next visit starts fresh.
      res.clearCookie('cart_token')
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

// ── helpers ────────────────────────────────────────────────────────

async function resolveCart(req: StorefrontRequest): Promise<any | null> {
  const token = req.cookies?.cart_token || req.headers['x-cart-token']
  if (!token) return null
  return await CartEngine.resolveOrCreate({
    sessionToken: String(token),
    channelCode: req.salesChannel?.code,
  }).catch(() => null)
}

function setCartCookie(res: Response, token: string): void {
  res.cookie('cart_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 90 * 24 * 60 * 60 * 1000,
  })
}
