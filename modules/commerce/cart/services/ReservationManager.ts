import { logger, ModelRegistry } from '@buildlish/core'
import { CartReservation } from '../models/CartReservation.model'

/**
 * ReservationManager — holds inventory for in-checkout carts.
 *
 * The contract: when a cart enters `checkout`, every line gets a
 * reservation row that expires in 15 minutes by default. Each
 * storefront checkout step (address, payment, confirm) extends
 * the TTL via `refresh()`. Conversion calls `consume()`; cart
 * cancellation calls `release()`.
 *
 * Stock availability queries (PDPs) honour unexpired held
 * reservations so two shoppers can't grab the last unit. The
 * inventory module (when loaded) sees these via
 * `availableForSale()`.
 *
 * Soft-coupled to inventory: if no inventory module is loaded,
 * the reservations still record (for analytics) but don't enforce
 * a hard cap.
 */
export interface ReserveInput {
  cartId: string
  cartLineId: string
  productId: string
  qty: number
  ttlMinutes?: number
}

const DEFAULT_TTL_MINUTES = 15

export class ReservationManager {
  /** Hold qty for a line. Idempotent on cartLineId — re-reserve
   *  just refreshes the existing row's expiry + qty. */
  static async reserve(input: ReserveInput): Promise<any | null> {
    try {
      const ttl = input.ttlMinutes ?? DEFAULT_TTL_MINUTES
      const expiresAt = new Date(Date.now() + ttl * 60_000).toISOString()
      const existing: any[] = await (CartReservation as any).findAll({
        where: { cartLineId: input.cartLineId, status: 'held' }, limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        await (CartReservation as any).update(existing[0].id, { qty: input.qty, expiresAt })
        return await (CartReservation as any).findById(existing[0].id)
      }
      return await (CartReservation as any).create({
        cartId: input.cartId,
        cartLineId: input.cartLineId,
        productId: input.productId,
        qty: input.qty,
        expiresAt,
        status: 'held',
      })
    } catch (err: any) {
      logger.warn?.(`[ReservationManager] reserve failed: ${err?.message || err}`)
      return null
    }
  }

  /** Bump the expiry on every existing held reservation for a cart. */
  static async refresh(cartId: string, ttlMinutes = DEFAULT_TTL_MINUTES): Promise<void> {
    try {
      const rows: any[] = await (CartReservation as any).findAll({
        where: { cartId, status: 'held' }, limit: 200,
      } as any).catch(() => [])
      const expiresAt = new Date(Date.now() + ttlMinutes * 60_000).toISOString()
      for (const r of rows) {
        await (CartReservation as any).update(r.id, { expiresAt }).catch(() => null)
      }
    } catch (err: any) {
      logger.warn?.(`[ReservationManager] refresh failed: ${err?.message || err}`)
    }
  }

  /** Consume reservations (cart converted). Inventory module
   *  picks up actual stock movement. */
  static async consume(cartId: string): Promise<void> {
    try {
      const rows: any[] = await (CartReservation as any).findAll({
        where: { cartId, status: 'held' }, limit: 200,
      } as any).catch(() => [])
      for (const r of rows) {
        await (CartReservation as any).update(r.id, {
          status: 'consumed',
          settledAt: new Date().toISOString(),
          settledReason: 'cart_converted',
        }).catch(() => null)
      }
    } catch (err: any) {
      logger.warn?.(`[ReservationManager] consume failed: ${err?.message || err}`)
    }
  }

  /** Release reservations (cart abandoned / line removed). */
  static async release(input: { cartId?: string; cartLineId?: string; reason?: string }): Promise<void> {
    try {
      const where: Record<string, any> = { status: 'held' }
      if (input.cartLineId) where.cartLineId = input.cartLineId
      else if (input.cartId) where.cartId = input.cartId
      else return
      const rows: any[] = await (CartReservation as any).findAll({ where, limit: 200 } as any).catch(() => [])
      for (const r of rows) {
        await (CartReservation as any).update(r.id, {
          status: 'released',
          settledAt: new Date().toISOString(),
          settledReason: input.reason || 'cart_abandoned',
        }).catch(() => null)
      }
    } catch (err: any) {
      logger.warn?.(`[ReservationManager] release failed: ${err?.message || err}`)
    }
  }

  /**
   * Held qty for a product across all unexpired reservations.
   * Storefront PDPs subtract this from on-hand inventory to show
   * accurate available counts.
   */
  static async heldQtyForProduct(productId: string): Promise<number> {
    const now = new Date().toISOString()
    const rows: any[] = await (CartReservation as any).findAll({
      where: { productId, status: 'held' }, limit: 1000,
    } as any).catch(() => [])
    let total = 0
    for (const r of rows) {
      if (r.expiresAt && r.expiresAt > now) total += Number(r.qty || 0)
    }
    return total
  }

  /** Periodic GC for expired-but-not-settled rows. Drives the
   *  abandonment + recovery pipeline downstream. */
  static async gcExpired(): Promise<number> {
    const now = new Date().toISOString()
    const rows: any[] = await (CartReservation as any).findAll({
      where: { status: 'held' }, limit: 1000,
    } as any).catch(() => [])
    let n = 0
    for (const r of rows) {
      if (r.expiresAt && r.expiresAt <= now) {
        await (CartReservation as any).update(r.id, {
          status: 'expired',
          settledAt: now,
          settledReason: 'ttl_expired',
        }).catch(() => null)
        n++
      }
    }
    return n
  }
}
