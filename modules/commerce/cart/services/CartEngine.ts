import { logger, ModelRegistry } from '@buildlish/core'
import { randomBytes } from 'crypto'
import { Cart } from '../models/Cart.model'
import { CartLine } from '../models/CartLine.model'
import { CartAddress } from '../models/CartAddress.model'
import { PriceEngine } from './PriceEngine'
import { ReservationManager } from './ReservationManager'

/**
 * CartEngine — every cart action goes through here.
 *
 * Responsibilities:
 *   • Create / resume a cart (anonymous or customer)
 *   • Add / update / remove lines
 *   • Apply / remove promotions (delegates to PromotionEngine
 *     when commerce.promotions is loaded)
 *   • Set shipping / billing address
 *   • Pick shipping method + payment provider
 *   • Move to checkout (reserves inventory)
 *   • Convert to sales_order on payment capture
 *   • Recompute totals after every mutation
 *
 * The engine is the single mutation surface for the storefront
 * AND admin. Auto-CRUD on the model tables bypasses business
 * rules — clients should hit /api/cart/* or /store/cart/*.
 *
 * Snapshots: every line stores `productName`, `unitPrice`,
 * `taxRate` AT TIME OF ADD. Future product changes don't
 * retroactively change the cart's display or math.
 */
export class CartEngine {
  // ── Lifecycle ────────────────────────────────────────────────

  /**
   * Find-or-create cart. Either resolve by `cartId` /
   * `sessionToken`, OR create a fresh one anchored to the chosen
   * (channel, region).
   */
  static async resolveOrCreate(input: {
    cartId?: string
    sessionToken?: string
    channelCode?: string
    regionCode?: string
    customerId?: string
  }): Promise<any> {
    let cart: any = null

    if (input.cartId) {
      cart = await (Cart as any).findById(input.cartId).catch(() => null)
    }
    if (!cart && input.sessionToken) {
      const rows: any[] = await (Cart as any).findAll({
        where: { sessionToken: input.sessionToken }, limit: 1,
      } as any).catch(() => [])
      cart = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
    }
    if (cart) {
      await (Cart as any).update(cart.id, { lastActivityAt: new Date().toISOString() }).catch(() => null)
      return await (Cart as any).findById(cart.id)
    }

    // Create.
    const channel = input.channelCode ? await this.resolveChannel(input.channelCode) : null
    const region = input.regionCode ? await this.resolveRegion(input.regionCode) : (channel?.defaultRegionId ? await this.resolveRegionById(channel.defaultRegionId) : null)
    if (!channel) throw cartError('channel_required', 'channelCode is required to create a cart', 400)
    if (!region) throw cartError('region_required', 'No region available; pass regionCode or set channel.defaultRegionId', 400)

    return await (Cart as any).create({
      sessionToken: input.sessionToken || newSessionToken(),
      channelId: channel.id,
      channelCode: channel.code,
      regionId: region.id,
      regionCode: region.code,
      currencyCode: region.currencyCode,
      customerId: input.customerId ?? null,
      state: 'active',
      lastActivityAt: new Date().toISOString(),
    })
  }

  // ── Lines ────────────────────────────────────────────────────

  static async addLine(input: {
    cartId: string
    productId: string
    qty?: number
  }): Promise<any> {
    const cart: any = await (Cart as any).findById(input.cartId).catch(() => null)
    if (!cart) throw cartError('cart_not_found', 'Cart not found', 404)
    if (!['active', 'checkout'].includes(cart.state)) {
      throw cartError('cart_locked', `Cart is ${cart.state}`, 409)
    }

    const product = await this.resolveProduct(input.productId)
    if (!product) throw cartError('product_not_found', 'Product not found', 404)

    const qty = input.qty ?? 1
    const priced = await PriceEngine.resolve({
      productId: product.id,
      channelId: cart.channelId,
      regionId: cart.regionId,
      customerGroupId: cart.customerGroupId,
      qty,
    })

    const subtotal = round2(priced.unitPrice * qty)
    const taxAmount = round2(subtotal * (priced.taxRate || 0))
    const total = round2(subtotal + taxAmount)

    // Merge with an existing line for the same product (common
    // shopper expectation: "+1 to my latte" not "two separate lattes").
    const existingLines: any[] = await (CartLine as any).findAll({
      where: { cartId: cart.id, productId: product.id }, limit: 1,
    } as any).catch(() => [])
    let line: any
    if (Array.isArray(existingLines) && existingLines.length > 0) {
      const cur = existingLines[0]
      const newQty = Number(cur.qty || 0) + qty
      await (CartLine as any).update(cur.id, {
        qty: newQty,
        subtotalAmount: round2(Number(cur.unitPrice) * newQty),
        taxAmount: round2(Number(cur.unitPrice) * newQty * (Number(cur.taxRate) || 0)),
        totalAmount: round2(Number(cur.unitPrice) * newQty * (1 + Number(cur.taxRate || 0))),
      })
      line = await (CartLine as any).findById(cur.id)
    } else {
      line = await (CartLine as any).create({
        cartId: cart.id,
        productId: product.id,
        productName: product.name || product.code,
        productCode: product.code,
        productImageUrl: product.imageUrl ?? null,
        uom: product.saleUom || product.uomCode || 'each',
        qty,
        unitPrice: priced.unitPrice,
        taxRate: priced.taxRate,
        subtotalAmount: subtotal,
        taxAmount,
        totalAmount: total,
      })
    }

    await this.recomputeTotals(cart.id)
    await this.maybeReserve(line)
    return line
  }

  static async updateLineQty(input: { lineId: string; qty: number }): Promise<any> {
    const line: any = await (CartLine as any).findById(input.lineId).catch(() => null)
    if (!line) throw cartError('line_not_found', 'Line not found', 404)
    if (input.qty <= 0) {
      await this.removeLine({ lineId: input.lineId })
      return null
    }
    const subtotal = round2(Number(line.unitPrice) * input.qty)
    const taxAmount = round2(subtotal * Number(line.taxRate || 0))
    await (CartLine as any).update(line.id, {
      qty: input.qty,
      subtotalAmount: subtotal,
      taxAmount,
      totalAmount: round2(subtotal + taxAmount),
    })
    await this.recomputeTotals(line.cartId)
    await this.maybeReserve(await (CartLine as any).findById(line.id))
    return await (CartLine as any).findById(line.id)
  }

  static async removeLine(input: { lineId: string }): Promise<void> {
    const line: any = await (CartLine as any).findById(input.lineId).catch(() => null)
    if (!line) return
    await ReservationManager.release({ cartLineId: line.id, reason: 'line_removed' })
    await (CartLine as any).delete(line.id)
    await this.recomputeTotals(line.cartId)
  }

  // ── Address ──────────────────────────────────────────────────

  static async setAddress(input: {
    cartId: string
    kind: 'shipping' | 'billing'
    address: any
  }): Promise<any> {
    const existing: any[] = await (CartAddress as any).findAll({
      where: { cartId: input.cartId, kind: input.kind }, limit: 1,
    } as any).catch(() => [])
    if (Array.isArray(existing) && existing.length > 0) {
      await (CartAddress as any).update(existing[0].id, input.address)
      return await (CartAddress as any).findById(existing[0].id)
    }
    return await (CartAddress as any).create({
      cartId: input.cartId,
      kind: input.kind,
      ...input.address,
    })
  }

  // ── Checkout / convert ─────────────────────────────────────

  /** Move to checkout. Re-reserves every line at TTL = 15 min. */
  static async startCheckout(cartId: string): Promise<any> {
    const cart: any = await (Cart as any).findById(cartId).catch(() => null)
    if (!cart) throw cartError('cart_not_found', 'Cart not found', 404)
    if (cart.state === 'converted') throw cartError('cart_locked', 'Cart already converted', 409)
    if (cart.state !== 'checkout') {
      await (Cart as any).update(cart.id, { state: 'checkout' })
    }
    const lines: any[] = await (CartLine as any).findAll({
      where: { cartId: cart.id }, limit: 200,
    } as any).catch(() => [])
    for (const line of lines) await this.maybeReserve(line)
    return await (Cart as any).findById(cart.id)
  }

  /**
   * Convert cart → sales_order. Returns the new order id.
   *
   * Soft integration with operations.sales: if its sales_orders
   * model is registered, we INSERT a row + order_lines. Otherwise
   * we still flip the cart to `converted` so the storefront flow
   * completes; merchant gets a placeholder until they install
   * operations.sales.
   */
  static async convertToOrder(cartId: string, opts: {
    paymentProviderCode?: string
    paidAmount?: number
  } = {}): Promise<{ cart: any; salesOrderId: string | null }> {
    const cart: any = await (Cart as any).findById(cartId).catch(() => null)
    if (!cart) throw cartError('cart_not_found', 'Cart not found', 404)
    if (cart.state === 'converted') return { cart, salesOrderId: cart.salesOrderId }
    if (!['active', 'checkout'].includes(cart.state)) {
      throw cartError('cart_locked', `Cannot convert ${cart.state} cart`, 409)
    }

    // Try to create a sales_order row.
    let salesOrderId: string | null = null
    const SalesOrder: any = ModelRegistry.get('ops_sales_orders') ?? ModelRegistry.get('sales_orders')
    const SalesOrderLine: any = ModelRegistry.get('ops_sales_order_lines') ?? ModelRegistry.get('sales_order_lines')
    if (SalesOrder) {
      try {
        const order = await SalesOrder.create({
          customerId: cart.customerId ?? null,
          subtotalAmount: cart.subtotalAmount,
          discountAmount: cart.discountAmount,
          shippingAmount: cart.shippingAmount,
          taxAmount: cart.taxAmount,
          totalAmount: cart.totalAmount,
          currencyCode: cart.currencyCode,
          state: 'confirmed',
          channelCode: cart.channelCode,
          metadata: { cartId: cart.id, commerceKind: 'online' },
        })
        salesOrderId = order.id
        if (SalesOrderLine) {
          const lines: any[] = await (CartLine as any).findAll({
            where: { cartId: cart.id }, limit: 200,
          } as any).catch(() => [])
          for (const l of lines) {
            await SalesOrderLine.create({
              orderId: order.id,
              productId: l.productId,
              productName: l.productName,
              qty: l.qty,
              unitPrice: l.unitPrice,
              subtotalAmount: l.subtotalAmount,
              taxAmount: l.taxAmount,
              totalAmount: l.totalAmount,
            }).catch(() => null)
          }
        }
      } catch (err: any) {
        logger.warn?.(`[CartEngine] convert → sales_order failed: ${err?.message}`)
      }
    }

    await ReservationManager.consume(cart.id)
    await (Cart as any).update(cart.id, {
      state: 'converted',
      convertedAt: new Date().toISOString(),
      salesOrderId,
      paymentProviderCode: opts.paymentProviderCode ?? cart.paymentProviderCode,
    })
    return { cart: await (Cart as any).findById(cart.id), salesOrderId }
  }

  // ── Abandonment cron entry ──────────────────────────────────

  /** Cron-runnable: mark stale active/checkout carts as abandoned. */
  static async sweepAbandoned(opts: { staleMinutes?: number } = {}): Promise<number> {
    const stale = opts.staleMinutes ?? 60 * 24
    const cutoff = new Date(Date.now() - stale * 60_000).toISOString()
    let n = 0
    for (const state of ['active', 'checkout']) {
      const rows: any[] = await (Cart as any).findAll({
        where: { state }, limit: 1000,
      } as any).catch(() => [])
      for (const c of rows) {
        if (c.lastActivityAt && c.lastActivityAt < cutoff) {
          await (Cart as any).update(c.id, { state: 'abandoned' }).catch(() => null)
          await ReservationManager.release({ cartId: c.id, reason: 'cart_abandoned' })
          n++
        }
      }
    }
    return n
  }

  // ── Internals ────────────────────────────────────────────────

  private static async resolveProduct(productId: string): Promise<any | null> {
    const Product: any = ModelRegistry.get('products')
    if (!Product) return null
    return await Product.findById(productId).catch(() => null)
  }

  private static async resolveChannel(code: string): Promise<any | null> {
    const Channel: any = ModelRegistry.get('commerce_sales_channels')
    if (!Channel) return null
    const rows: any[] = await Channel.findAll({ where: { code }, limit: 1 }).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }
  private static async resolveRegion(code: string): Promise<any | null> {
    const Region: any = ModelRegistry.get('commerce_regions')
    if (!Region) return null
    const rows: any[] = await Region.findAll({ where: { code }, limit: 1 }).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }
  private static async resolveRegionById(id: string): Promise<any | null> {
    const Region: any = ModelRegistry.get('commerce_regions')
    if (!Region) return null
    return await Region.findById(id).catch(() => null)
  }

  private static async recomputeTotals(cartId: string): Promise<void> {
    const lines: any[] = await (CartLine as any).findAll({
      where: { cartId }, limit: 500,
    } as any).catch(() => [])
    const subtotal = round2(sum(lines.map((l) => Number(l.subtotalAmount || 0))))
    const taxAmount = round2(sum(lines.map((l) => Number(l.taxAmount || 0))))
    const discount = round2(sum(lines.map((l) => Number(l.discountAmount || 0))))
    const total = round2(subtotal + taxAmount - discount)
    await (Cart as any).update(cartId, {
      subtotalAmount: subtotal,
      taxAmount,
      discountAmount: discount,
      totalAmount: total,
      lastActivityAt: new Date().toISOString(),
    })
  }

  private static async maybeReserve(line: any | null): Promise<void> {
    if (!line) return
    const cart: any = await (Cart as any).findById(line.cartId).catch(() => null)
    if (!cart) return
    // Only reserve when we're actually in checkout. Active-cart
    // shoppers may abandon at any moment; reserving would tie up
    // inventory unnecessarily.
    if (cart.state !== 'checkout') return
    await ReservationManager.reserve({
      cartId: cart.id,
      cartLineId: line.id,
      productId: line.productId,
      qty: Number(line.qty || 0),
    })
  }
}

// ── helpers ────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
function sum(arr: number[]): number {
  let s = 0
  for (const n of arr) s += n
  return s
}
function newSessionToken(): string {
  return randomBytes(20).toString('hex')
}
function cartError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
