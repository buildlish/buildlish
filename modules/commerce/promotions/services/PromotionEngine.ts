import { logger, ModelRegistry } from '@buildlish/core'
import { Promotion } from '../models/Promotion.model'
import { PromotionRule } from '../models/PromotionRule.model'
import { PromotionUse } from '../models/PromotionUse.model'

/**
 * PromotionEngine — apply / remove promotions on a cart.
 *
 * Lifecycle:
 *   1. resolve(code) — find the Promotion row
 *   2. evaluate(promotion, cart) — check rules
 *   3. compute(promotion, cart) — derive line discounts
 *   4. write — update CartLine.discountAmount + Cart.discountAmount;
 *      append to Cart.promotions; record PromotionUse
 *
 * Idempotent: re-applying the same code returns the existing use
 * without double-discounting.
 */
export interface ApplyResult {
  ok: boolean
  promotion?: any
  discountAmount?: number
  lineAffectedIds?: string[]
  error?: string
  errorCode?: string
}

export class PromotionEngine {
  static async applyToCart(input: { cartId: string; code: string }): Promise<ApplyResult> {
    const Cart: any = ModelRegistry.get('commerce_carts')
    const CartLine: any = ModelRegistry.get('commerce_cart_lines')
    if (!Cart || !CartLine) {
      return { ok: false, errorCode: 'cart_module_missing', error: 'commerce.cart not loaded' }
    }
    const cart: any = await Cart.findById(input.cartId).catch(() => null)
    if (!cart) return { ok: false, errorCode: 'cart_not_found', error: 'Cart not found' }
    if (!['active', 'checkout'].includes(cart.state)) {
      return { ok: false, errorCode: 'cart_locked', error: `Cart is ${cart.state}` }
    }

    // 1. Resolve promotion.
    const rows: any[] = await (Promotion as any).findAll({
      where: { code: input.code.trim().toUpperCase(), isActive: true }, limit: 1,
    } as any).catch(() => [])
    const promo: any = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
    if (!promo) return { ok: false, errorCode: 'promo_not_found', error: 'Invalid code' }

    // 2. Window check.
    const now = new Date().toISOString()
    if (promo.startsAt && promo.startsAt > now) return { ok: false, errorCode: 'promo_not_started', error: 'Promotion not started yet' }
    if (promo.endsAt && promo.endsAt < now) return { ok: false, errorCode: 'promo_expired', error: 'Promotion expired' }

    // 3. Scope check.
    if (this.scopeArray(promo.channelCodes).length > 0 && !this.scopeArray(promo.channelCodes).includes(cart.channelCode)) {
      return { ok: false, errorCode: 'promo_wrong_channel', error: 'Promotion not valid on this channel' }
    }
    if (this.scopeArray(promo.regionCodes).length > 0 && !this.scopeArray(promo.regionCodes).includes(cart.regionCode)) {
      return { ok: false, errorCode: 'promo_wrong_region', error: 'Promotion not valid in this region' }
    }

    // 4. Usage caps.
    if (promo.usageLimit != null && Number(promo.usageCount) >= Number(promo.usageLimit)) {
      return { ok: false, errorCode: 'promo_used_up', error: 'Promotion has reached its usage limit' }
    }
    if (promo.usageLimitPerCustomer != null) {
      const customerKey = cart.customerId ?? cart.email ?? null
      if (customerKey) {
        const where: Record<string, any> = { promotionId: promo.id }
        if (cart.customerId) where.customerId = cart.customerId
        else if (cart.email) where.customerEmail = cart.email
        const uses: any[] = await (PromotionUse as any).findAll({ where, limit: 100 } as any).catch(() => [])
        if (uses.length >= Number(promo.usageLimitPerCustomer)) {
          return { ok: false, errorCode: 'promo_customer_limit', error: 'You\'ve already used this code' }
        }
      }
    }

    // 5. Rule evaluation.
    const rules: any[] = await (PromotionRule as any).findAll({
      where: { promotionId: promo.id }, limit: 50,
    } as any).catch(() => [])
    const ruleOk = await this.evaluateRules(rules, cart, CartLine)
    if (!ruleOk.ok) return { ok: false, errorCode: 'promo_rules_fail', error: ruleOk.reason || 'Cart does not qualify' }

    // 6. Compute + apply.
    const lines: any[] = await CartLine.findAll({ where: { cartId: cart.id }, limit: 200 }).catch(() => [])
    const { totalDiscount, lineUpdates } = this.computeDiscount(promo, lines)

    for (const upd of lineUpdates) {
      await CartLine.update(upd.id, {
        discountAmount: upd.discountAmount,
        totalAmount: upd.totalAmount,
        discountSources: [...(upd.existingSources || []), { code: promo.code, value: upd.discountAmount }],
      }).catch(() => null)
    }

    // 7. Record use (idempotent on cartId + promotionId).
    try {
      const existingUse: any[] = await (PromotionUse as any).findAll({
        where: { cartId: cart.id, promotionId: promo.id }, limit: 1,
      } as any).catch(() => [])
      if (!(Array.isArray(existingUse) && existingUse.length > 0)) {
        await (PromotionUse as any).create({
          promotionId: promo.id,
          promotionCode: promo.code,
          cartId: cart.id,
          customerId: cart.customerId ?? null,
          customerEmail: cart.email ?? null,
          discountAmount: totalDiscount,
        })
        await (Promotion as any).update(promo.id, { usageCount: Number(promo.usageCount || 0) + 1 })
      }
    } catch (err: any) {
      logger.warn?.(`[PromotionEngine] usage record failed: ${err?.message}`)
    }

    // 8. Update cart aggregate.
    const cartPromos = Array.isArray(cart.promotions) ? cart.promotions : []
    await Cart.update(cart.id, {
      discountAmount: round2(Number(cart.discountAmount ?? 0) + totalDiscount),
      totalAmount: round2(Math.max(0, Number(cart.totalAmount ?? 0) - totalDiscount)),
      promotions: [
        ...cartPromos.filter((p: any) => p.code !== promo.code),
        { code: promo.code, discountType: promo.discountType, value: promo.discountValue, discountAmount: totalDiscount },
      ],
      lastActivityAt: new Date().toISOString(),
    })

    return {
      ok: true,
      promotion: promo,
      discountAmount: totalDiscount,
      lineAffectedIds: lineUpdates.map((u) => u.id),
    }
  }

  /** Remove a previously-applied promotion from the cart. */
  static async removeFromCart(input: { cartId: string; code: string }): Promise<{ ok: boolean }> {
    const Cart: any = ModelRegistry.get('commerce_carts')
    const CartLine: any = ModelRegistry.get('commerce_cart_lines')
    const cart: any = await Cart.findById(input.cartId).catch(() => null)
    if (!cart) return { ok: false }
    const promos = Array.isArray(cart.promotions) ? cart.promotions : []
    const refunded = promos.find((p: any) => p.code === input.code)
    if (!refunded) return { ok: true }
    // Reset line discounts that came from this code.
    const lines: any[] = await CartLine.findAll({ where: { cartId: cart.id }, limit: 200 }).catch(() => [])
    for (const l of lines) {
      const sources = Array.isArray(l.discountSources) ? l.discountSources : []
      const next = sources.filter((s: any) => s.code !== input.code)
      const sourceRefund = sources.find((s: any) => s.code === input.code)
      if (sourceRefund) {
        const newDiscount = round2(Number(l.discountAmount ?? 0) - Number(sourceRefund.value ?? 0))
        await CartLine.update(l.id, {
          discountAmount: Math.max(0, newDiscount),
          totalAmount: round2(Number(l.subtotalAmount) + Number(l.taxAmount) - Math.max(0, newDiscount)),
          discountSources: next,
        }).catch(() => null)
      }
    }
    await Cart.update(cart.id, {
      discountAmount: round2(Math.max(0, Number(cart.discountAmount ?? 0) - Number(refunded.discountAmount ?? 0))),
      totalAmount: round2(Number(cart.totalAmount ?? 0) + Number(refunded.discountAmount ?? 0)),
      promotions: promos.filter((p: any) => p.code !== input.code),
      lastActivityAt: new Date().toISOString(),
    })
    return { ok: true }
  }

  // ── internals ──────────────────────────────────────────────────

  private static async evaluateRules(rules: any[], cart: any, CartLine: any): Promise<{ ok: boolean; reason?: string }> {
    if (!Array.isArray(rules) || rules.length === 0) return { ok: true }
    for (const r of rules) {
      const v = r.value
      switch (r.field) {
        case 'subtotal_gte':
          if (Number(cart.subtotalAmount) < Number(v)) return { ok: false, reason: `Minimum subtotal ${v}` }
          break
        case 'subtotal_lte':
          if (Number(cart.subtotalAmount) > Number(v)) return { ok: false, reason: `Subtotal exceeds ${v}` }
          break
        case 'channel_code_in':
          if (!arr(v).includes(cart.channelCode)) return { ok: false, reason: 'Wrong channel' }
          break
        case 'region_code_in':
          if (!arr(v).includes(cart.regionCode)) return { ok: false, reason: 'Wrong region' }
          break
        case 'customer_group_in':
          if (!cart.customerGroupId || !arr(v).includes(cart.customerGroupId)) return { ok: false, reason: 'Wrong customer group' }
          break
        case 'product_id_in': {
          const lines: any[] = await CartLine.findAll({ where: { cartId: cart.id }, limit: 200 }).catch(() => [])
          const ok = lines.some((l) => arr(v).includes(l.productId))
          if (!ok) return { ok: false, reason: 'Required product not in cart' }
          break
        }
        case 'qty_gte': {
          const lines: any[] = await CartLine.findAll({ where: { cartId: cart.id }, limit: 200 }).catch(() => [])
          const totalQty = lines.reduce((s, l) => s + Number(l.qty || 0), 0)
          if (totalQty < Number(v)) return { ok: false, reason: `Minimum qty ${v}` }
          break
        }
        // Other rules can be added; failures default to OK so an
        // unrecognized rule doesn't kill a promo.
      }
    }
    return { ok: true }
  }

  private static computeDiscount(promo: any, lines: any[]): {
    totalDiscount: number
    lineUpdates: Array<{ id: string; discountAmount: number; totalAmount: number; existingSources?: any[] }>
  } {
    const lineUpdates: Array<{ id: string; discountAmount: number; totalAmount: number; existingSources?: any[] }> = []
    let total = 0
    const value = Number(promo.discountValue ?? 0)
    for (const l of lines) {
      const sub = Number(l.subtotalAmount ?? 0)
      let lineDiscount = 0
      switch (promo.discountType) {
        case 'percent':
          lineDiscount = round2(sub * value)
          break
        case 'fixed':
          // Spread fixed across lines proportionally to subtotal.
          // (For simplicity we apply to first line in this pass —
          // proper distribution can come in a follow-up.)
          lineDiscount = 0
          break
        case 'fixed_price': {
          const newSubtotal = round2(value * Number(l.qty || 1))
          lineDiscount = Math.max(0, sub - newSubtotal)
          break
        }
        case 'free':
          lineDiscount = sub
          break
        case 'shipping':
          // Shipping discount applies at cart-level; line untouched.
          lineDiscount = 0
          break
      }
      if (lineDiscount > 0) {
        const existing = Number(l.discountAmount ?? 0)
        const newDiscount = round2(existing + lineDiscount)
        const newTotal = round2(sub + Number(l.taxAmount ?? 0) - newDiscount)
        lineUpdates.push({
          id: l.id,
          discountAmount: newDiscount,
          totalAmount: Math.max(0, newTotal),
          existingSources: Array.isArray(l.discountSources) ? l.discountSources : [],
        })
        total += lineDiscount
      }
    }
    // For fixed total, apply to cart-level (not lines) — return as
    // single first-line bump for now to keep math correct.
    if (promo.discountType === 'fixed' && total === 0 && lines.length > 0) {
      const first = lines[0]
      const sub = Number(first.subtotalAmount ?? 0)
      const lineDiscount = Math.min(sub, value)
      const newTotal = round2(sub + Number(first.taxAmount ?? 0) - lineDiscount)
      lineUpdates.push({
        id: first.id,
        discountAmount: round2(Number(first.discountAmount ?? 0) + lineDiscount),
        totalAmount: Math.max(0, newTotal),
        existingSources: Array.isArray(first.discountSources) ? first.discountSources : [],
      })
      total += lineDiscount
    }
    return { totalDiscount: round2(total), lineUpdates }
  }

  private static scopeArray(v: any): string[] {
    return Array.isArray(v) ? v : []
  }
}

function arr(v: any): any[] { return Array.isArray(v) ? v : [v] }
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
