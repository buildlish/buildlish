import type { Request, Response, RouterType } from '@buildlish/core'

import { GiftCardEngine } from '../services/GiftCardEngine'
import { Router } from "@buildlish/core";

/**
 * Admin gift-card routes. Storefront integrations use these:
 *
 *   POST /api/commerce/gift-cards/issue        manager-issued or via cart purchase
 *   GET  /api/commerce/gift-cards/balance/:code
 *   POST /api/commerce/gift-cards/redeem       { code, cartId, amount? }
 *   POST /api/commerce/gift-cards/void         { code, reason? }
 */
export function createGiftCardsRouter(): RouterType {
  const router = Router()

  router.post('/gift-cards/issue', async (req: Request, res: Response) => {
    try {
      const card = await GiftCardEngine.issue({
        amount: Number(req.body?.amount ?? 0),
        currency: String(req.body?.currency || 'USD'),
        purchaserCartId: req.body?.purchaserCartId,
        purchaserCustomerId: req.body?.purchaserCustomerId,
        recipientEmail: req.body?.recipientEmail,
        recipientName: req.body?.recipientName,
        recipientCustomerId: req.body?.recipientCustomerId,
        message: req.body?.message,
        deliverAt: req.body?.deliverAt,
        expiresAt: req.body?.expiresAt,
        designCode: req.body?.designCode,
      })
      res.json({ ok: true, card })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/gift-cards/balance/:code', async (req: Request, res: Response) => {
    const balance = await GiftCardEngine.balance(req.params.code)
    if (!balance) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(balance)
  })

  router.post('/gift-cards/redeem', async (req: Request, res: Response) => {
    try {
      const result = await GiftCardEngine.redeem({
        code: String(req.body?.code || ''),
        cartId: String(req.body?.cartId || ''),
        amount: req.body?.amount != null ? Number(req.body.amount) : undefined,
        actorRef: req.body?.actorRef,
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.post('/gift-cards/void', async (req: Request, res: Response) => {
    try {
      const card = await GiftCardEngine.voidCard({
        code: String(req.body?.code || ''),
        reason: req.body?.reason,
      })
      res.json({ ok: true, card })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
