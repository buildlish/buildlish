import type { Request, Response, RouterType } from '@buildlish/core'

import { PromotionEngine } from '../services/PromotionEngine'
import { Router } from "@buildlish/core";

/**
 * /api/commerce/promotions/{apply,remove} — admin-side.
 * Storefront equivalent: /store/cart/promotions/* (mounted by the
 * storefront module).
 */
export function createPromotionsRouter(): RouterType {
  const router = Router()

  router.post('/promotions/apply', async (req: Request, res: Response) => {
    const result = await PromotionEngine.applyToCart({
      cartId: String(req.body?.cartId || ''),
      code: String(req.body?.code || ''),
    })
    if (result.ok) res.json(result)
    else res.status(result.errorCode === 'cart_not_found' ? 404 : 400).json(result)
  })

  router.post('/promotions/remove', async (req: Request, res: Response) => {
    const result = await PromotionEngine.removeFromCart({
      cartId: String(req.body?.cartId || ''),
      code: String(req.body?.code || ''),
    })
    res.json(result)
  })

  return router
}
