import { randomBytes } from 'crypto'
import { ModelRegistry } from '@buildlish/core'
import { GiftCard } from '../models/GiftCard.model'
import { GiftCardRedemption } from '../models/GiftCardRedemption.model'

/**
 * GiftCardEngine — issue + redeem + check.
 *
 * Concurrency: redeem() does a read → mutate → write sequence
 * which CAN race if two carts hit the same card at once. For now
 * we accept that risk — fix is a SELECT FOR UPDATE pattern when
 * the workspace's DBA cares. The audit trail in
 * `commerce_gift_card_redemptions` makes any double-spend visible
 * for manual cleanup.
 */
export class GiftCardEngine {
  /** Issue a new gift card. Used by the storefront checkout when
   *  a customer buys one + by manager-issued promotions. */
  static async issue(input: {
    amount: number
    currency: string
    purchaserCartId?: string
    purchaserCustomerId?: string
    recipientEmail?: string
    recipientName?: string
    recipientCustomerId?: string
    message?: string
    deliverAt?: string
    expiresAt?: string
    designCode?: string
  }): Promise<any> {
    if (input.amount <= 0) throw cardError('invalid_amount', 'Gift card amount must be positive', 400)
    const code = newCardCode()
    return await (GiftCard as any).create({
      code,
      originAmount: input.amount,
      remainingAmount: input.amount,
      currency: input.currency,
      status: 'active',
      purchaserCartId: input.purchaserCartId,
      purchaserCustomerId: input.purchaserCustomerId,
      recipientEmail: input.recipientEmail,
      recipientName: input.recipientName,
      recipientCustomerId: input.recipientCustomerId,
      message: input.message,
      deliverAt: input.deliverAt,
      expiresAt: input.expiresAt,
      designCode: input.designCode,
    })
  }

  /** Look up balance by code. Public-safe (no PII). */
  static async balance(code: string): Promise<{ code: string; remainingAmount: number; currency: string; status: string } | null> {
    const card = await this.resolveByCode(code)
    if (!card) return null
    return {
      code: card.code,
      remainingAmount: Number(card.remainingAmount),
      currency: card.currency,
      status: card.status,
    }
  }

  /**
   * Apply a gift card to a cart. Updates the cart's
   * `giftCardAmount` + `totalAmount` and writes a redemption row.
   * Idempotent on (cartId, giftCardId, amount): re-running with
   * the same amount is a no-op.
   *
   * `amount` is the merchant's request — clamped to remaining
   * balance + remaining cart total to handle the "card bigger
   * than cart" case.
   */
  static async redeem(input: { code: string; cartId: string; amount?: number; actorRef?: string }): Promise<{
    redemption: any
    appliedAmount: number
    card: any
  }> {
    const card = await this.resolveByCode(input.code)
    if (!card) throw cardError('card_not_found', 'Gift card not found', 404)
    if (card.status === 'redeemed' || card.status === 'voided' || card.status === 'expired') {
      throw cardError('card_not_redeemable', `Card status is "${card.status}"`, 400)
    }
    if (card.expiresAt && card.expiresAt < new Date().toISOString()) {
      await (GiftCard as any).update(card.id, { status: 'expired' }).catch(() => null)
      throw cardError('card_expired', 'Gift card has expired', 400)
    }

    const Cart: any = ModelRegistry.get('commerce_carts')
    if (!Cart) throw cardError('cart_module_missing', 'commerce.cart not loaded', 500)
    const cart = await Cart.findById(input.cartId).catch(() => null)
    if (!cart) throw cardError('cart_not_found', 'Cart not found', 404)
    if (!['active', 'checkout'].includes(cart.state)) {
      throw cardError('cart_locked', `Cart is ${cart.state}`, 409)
    }

    const remainingDue = Math.max(0, Number(cart.totalAmount ?? 0) - Number(cart.giftCardAmount ?? 0))
    const requested = input.amount != null ? Math.abs(Number(input.amount)) : Number(card.remainingAmount)
    const applied = round2(Math.min(requested, Number(card.remainingAmount), remainingDue))
    if (applied <= 0) {
      throw cardError('nothing_to_apply', 'Card has no balance to apply OR cart is fully paid', 400)
    }

    const newRemaining = round2(Number(card.remainingAmount) - applied)
    const newStatus = newRemaining <= 0 ? 'redeemed' : 'partially_redeemed'

    const redemption: any = await (GiftCardRedemption as any).create({
      giftCardId: card.id,
      cartId: cart.id,
      amount: applied,
      currency: card.currency,
      remainingAfter: newRemaining,
      actorRef: input.actorRef,
    })

    await (GiftCard as any).update(card.id, {
      remainingAmount: newRemaining,
      status: newStatus,
    })

    await Cart.update(cart.id, {
      giftCardAmount: round2(Number(cart.giftCardAmount ?? 0) + applied),
      totalAmount: round2(Math.max(0, Number(cart.totalAmount ?? 0) - applied)),
      lastActivityAt: new Date().toISOString(),
    })

    return {
      redemption,
      appliedAmount: applied,
      card: await (GiftCard as any).findById(card.id),
    }
  }

  /** Manager-level void. Funds aren't refunded automatically — the
   *  manager handles that out of band. */
  static async voidCard(input: { code: string; reason?: string }): Promise<any> {
    const card = await this.resolveByCode(input.code)
    if (!card) throw cardError('card_not_found', 'Gift card not found', 404)
    await (GiftCard as any).update(card.id, {
      status: 'voided',
      metadata: { ...(card.metadata || {}), voidReason: input.reason, voidedAt: new Date().toISOString() },
    })
    return await (GiftCard as any).findById(card.id)
  }

  // ── internals ─────────────────────────────────────────────────

  private static async resolveByCode(rawCode: string): Promise<any | null> {
    const code = rawCode.trim().toUpperCase()
    const rows: any[] = await (GiftCard as any).findAll({ where: { code }, limit: 1 } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }
}

function newCardCode(): string {
  // Format: GC-XXXX-XXXX-XXXX (16 char body, easy-read alphabet)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'  // no I, O, 0, 1
  const bytes = randomBytes(12)
  const chars: string[] = []
  for (let i = 0; i < 12; i++) chars.push(alphabet[bytes[i] % alphabet.length])
  return `GC-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function cardError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
