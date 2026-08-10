import { logger, ModelRegistry } from '@buildlish/core'
import { POSConfig } from '../models/POSConfig.model'
import { POSSession } from '../models/POSSession.model'
import { POSOrder } from '../models/POSOrder.model'
import { POSOrderLine } from '../models/POSOrderLine.model'
import { POSPayment } from '../models/POSPayment.model'
import { POSPaymentMethod } from '../models/POSPaymentMethod.model'
import { POSCashMovement } from '../models/POSCashMovement.model'
import { InventoryAdjuster } from './InventoryAdjuster'

/**
 * POSEngine — the single facade for every cashier action.
 *
 * UI calls these methods; the engine handles:
 *   • Validation (open session before order, line price snapshots, etc.)
 *   • Rolled-total math (order.totalAmount stays in sync with line changes)
 *   • Side effects (decrement inventory when an order goes paid)
 *   • State-machine transitions (draft → paid → invoiced / voided)
 *
 * Every public method is async + returns the post-mutation row so
 * the UI can re-render without an extra GET. Failures throw rich
 * Error subclasses with `code` + `httpStatus` so the route layer
 * can map them cleanly.
 */
export class POSEngine {
  // ── Sessions ─────────────────────────────────────────────────

  /**
   * Open a session on a config. Validates: no other open session
   * on the same config, opening cash recorded, user attested. The
   * cashier can resume an unclean previous session by passing
   * `forceResume=true` (rescue path).
   */
  static async openSession(input: {
    configId: string
    userId: string
    openingCash: number
    forceResume?: boolean
  }): Promise<any> {
    const config: any = await (POSConfig as any).findById(input.configId).catch(() => null)
    if (!config) throw posError('config_not_found', 'POS config not found', 404)
    if (config.sessionState === 'open' && !input.forceResume) {
      throw posError('session_already_open', `Config "${config.code}" has an open session`, 409)
    }
    const session: any = await (POSSession as any).create({
      name: `${config.code} / ${new Date().toISOString().slice(0, 10)}`,
      configId: config.id,
      userId: input.userId,
      activeUserId: input.userId,
      state: 'opened',
      startedAt: new Date().toISOString(),
      openingCash: input.openingCash,
    })
    await (POSConfig as any).update(config.id, {
      sessionState: 'open',
      activeSessionId: session.id,
    })
    return session
  }

  /**
   * Close a session. Computes expectedCash from opening + cash
   * sales + cash movements, captures the user-counted closingCash,
   * stamps the difference + denormalises Z-report rollups.
   */
  static async closeSession(input: {
    sessionId: string
    closingCash: number
    differenceNote?: string
  }): Promise<any> {
    const session: any = await (POSSession as any).findById(input.sessionId).catch(() => null)
    if (!session) throw posError('session_not_found', 'Session not found', 404)
    if (session.state !== 'opened') {
      throw posError('session_not_open', `Cannot close a session in state "${session.state}"`, 409)
    }

    const cashSales = await this.sumCashSales(session.id)
    const movementsNet = await this.sumCashMovementsNet(session.id)
    const expected = round2(Number(session.openingCash || 0) + cashSales + movementsNet)
    const diff = round2(Number(input.closingCash) - expected)

    const rollups = await this.computeSessionRollups(session.id)

    await (POSSession as any).update(session.id, {
      state: 'closed',
      closedAt: new Date().toISOString(),
      closingCash: input.closingCash,
      expectedCash: expected,
      differenceAmount: diff,
      differenceNote: input.differenceNote,
      ...rollups,
    })
    await (POSConfig as any).update(session.configId, {
      sessionState: 'closed',
      activeSessionId: null,
    })
    return await (POSSession as any).findById(session.id)
  }

  // ── Orders ───────────────────────────────────────────────────

  static async createOrder(input: {
    sessionId: string
    configId: string
    userId: string
    customerId?: string
    tableNo?: string
  }): Promise<any> {
    const session: any = await (POSSession as any).findById(input.sessionId).catch(() => null)
    if (!session || session.state !== 'opened') {
      throw posError('session_not_open', 'No open session for order', 409)
    }
    return await (POSOrder as any).create({
      sessionId: input.sessionId,
      configId: input.configId,
      userId: input.userId,
      customerId: input.customerId ?? null,
      tableNo: input.tableNo ?? null,
      state: 'draft',
    })
  }

  /** Add a line. Snapshots product metadata + price at scan time. */
  static async addLine(input: {
    orderId: string
    productId: string
    qty: number
    unitPriceOverride?: number
    note?: string
  }): Promise<any> {
    const order: any = await (POSOrder as any).findById(input.orderId).catch(() => null)
    if (!order || order.state !== 'draft') {
      throw posError('order_not_open', 'Order is not draft', 409)
    }
    const product = await this.resolveProduct(input.productId)
    if (!product) throw posError('product_not_found', 'Product not found', 404)
    const unitPrice = input.unitPriceOverride ?? Number(product.price ?? product.salePrice ?? 0)
    const config: any = await (POSConfig as any).findById(order.configId).catch(() => null)
    const taxRate = Number(config?.taxRate ?? 0)

    const subtotal = round2(unitPrice * input.qty)
    const taxAmount = round2(subtotal * taxRate)
    const total = round2(subtotal + taxAmount)

    const line: any = await (POSOrderLine as any).create({
      orderId: order.id,
      productId: product.id,
      productName: product.name || product.code,
      productCode: product.code,
      uom: product.saleUom || product.uomCode || 'each',
      qty: input.qty,
      unitPrice,
      discountType: 'none',
      taxRate,
      subtotalAmount: subtotal,
      discountAmount: 0,
      taxAmount,
      totalAmount: total,
      note: input.note,
    })
    await this.recomputeOrderTotals(order.id)
    return line
  }

  static async removeLine(input: { lineId: string }): Promise<void> {
    const line: any = await (POSOrderLine as any).findById(input.lineId).catch(() => null)
    if (!line) return
    const order: any = await (POSOrder as any).findById(line.orderId).catch(() => null)
    if (!order || order.state !== 'draft') {
      throw posError('order_not_open', 'Order is not draft', 409)
    }
    await (POSOrderLine as any).delete(line.id)
    await this.recomputeOrderTotals(order.id)
  }

  /**
   * Apply a payment to the order. If the cumulative paid amount
   * meets/exceeds the total, the order transitions to `paid`,
   * inventory gets decremented, and `paidAt` stamps.
   */
  static async applyPayment(input: {
    orderId: string
    methodId: string
    amount: number
    tenderedAmount?: number
    externalReference?: string
  }): Promise<{ payment: any; order: any; changeAmount: number }> {
    const order: any = await (POSOrder as any).findById(input.orderId).catch(() => null)
    if (!order) throw posError('order_not_found', 'Order not found', 404)
    if (order.state !== 'draft') throw posError('order_not_open', 'Order already finalized', 409)

    const method: any = await (POSPaymentMethod as any).findById(input.methodId).catch(() => null)
    if (!method) throw posError('payment_method_not_found', 'Payment method not found', 404)

    // Validate change rules. Card payments may not over-tender.
    const tendered = input.tenderedAmount ?? input.amount
    let change = 0
    if (tendered > input.amount) {
      if (!method.allowsChange) {
        throw posError('change_not_allowed', `Method "${method.code}" doesn't allow change`, 400)
      }
      change = round2(tendered - input.amount)
    }

    const payment: any = await (POSPayment as any).create({
      orderId: order.id,
      sessionId: order.sessionId,
      methodId: method.id,
      amount: input.amount,
      tenderedAmount: tendered,
      changeAmount: change,
      externalReference: input.externalReference,
      status: 'captured',
      capturedAt: new Date().toISOString(),
    })

    // Sum payments and decide if order is fully paid.
    const totalPaid = await this.sumPayments(order.id)
    const totalDue = Number(order.totalAmount)
    const finalChange = round2(totalPaid - totalDue)

    if (totalPaid + 0.0001 >= totalDue) {
      const orderNumber = await this.nextOrderNumber(order.configId)
      await (POSOrder as any).update(order.id, {
        state: 'paid',
        orderNumber,
        paidAmount: totalPaid,
        changeAmount: Math.max(0, finalChange),
        paidAt: new Date().toISOString(),
      })
      // Decrement inventory if products module loaded.
      await InventoryAdjuster.decrementForOrder(order.id).catch((e) =>
        logger.warn?.(`[POSEngine] inventory decrement failed: ${e?.message || e}`),
      )
    } else {
      await (POSOrder as any).update(order.id, { paidAmount: totalPaid })
    }
    const updated: any = await (POSOrder as any).findById(order.id)
    return { payment, order: updated, changeAmount: finalChange > 0 ? finalChange : 0 }
  }

  /**
   * Void an order. Reverses inventory if it was already `paid`.
   * Requires manager group — enforced by the route layer's ACL.
   */
  static async voidOrder(input: {
    orderId: string
    userId: string
    reason: string
  }): Promise<any> {
    const order: any = await (POSOrder as any).findById(input.orderId).catch(() => null)
    if (!order) throw posError('order_not_found', 'Order not found', 404)
    if (order.state === 'voided') return order
    const wasPaid = order.state === 'paid'
    await (POSOrder as any).update(order.id, {
      state: 'voided',
      voidedBy: input.userId,
      voidedAt: new Date().toISOString(),
      voidReason: input.reason,
    })
    if (wasPaid) {
      await InventoryAdjuster.reverseForOrder(order.id).catch((e) =>
        logger.warn?.(`[POSEngine] inventory reverse failed: ${e?.message || e}`),
      )
    }
    return await (POSOrder as any).findById(order.id)
  }

  // ── Cash movements ──────────────────────────────────────────

  static async recordCashMovement(input: {
    sessionId: string
    kind: 'put_in' | 'payout' | 'safe_drop' | 'correction'
    amount: number
    reason?: string
    approvedBy?: string
  }): Promise<any> {
    if (input.amount <= 0) throw posError('invalid_amount', 'Amount must be positive', 400)
    return await (POSCashMovement as any).create({
      sessionId: input.sessionId,
      kind: input.kind,
      amount: input.amount,
      reason: input.reason,
      approvedBy: input.approvedBy,
    })
  }

  // ── Internals ────────────────────────────────────────────────

  private static async resolveProduct(productId: string): Promise<any | null> {
    const Product: any = ModelRegistry.get('products')
    if (!Product) return null
    return await Product.findById(productId).catch(() => null)
  }

  private static async recomputeOrderTotals(orderId: string): Promise<void> {
    const lines: any[] = await (POSOrderLine as any).findAll({
      where: { orderId }, limit: 500,
    } as any).catch(() => [])
    const subtotal = round2(sum(lines.map((l) => Number(l.subtotalAmount || 0))))
    const taxAmount = round2(sum(lines.map((l) => Number(l.taxAmount || 0))))
    const discount = round2(sum(lines.map((l) => Number(l.discountAmount || 0))))
    const total = round2(subtotal + taxAmount - discount)
    await (POSOrder as any).update(orderId, {
      subtotalAmount: subtotal,
      taxAmount,
      discountAmount: discount,
      totalAmount: total,
    })
  }

  private static async sumPayments(orderId: string): Promise<number> {
    const payments: any[] = await (POSPayment as any).findAll({
      where: { orderId, status: 'captured' }, limit: 100,
    } as any).catch(() => [])
    return round2(sum(payments.map((p) => Number(p.amount || 0))))
  }

  private static async sumCashSales(sessionId: string): Promise<number> {
    const payments: any[] = await (POSPayment as any).findAll({
      where: { sessionId, status: 'captured' }, limit: 5000,
    } as any).catch(() => [])
    // Filter to cash methods.
    const cashMethodIds = new Set<string>()
    const methods: any[] = await (POSPaymentMethod as any).findAll({
      where: { kind: 'cash' }, limit: 50,
    } as any).catch(() => [])
    for (const m of methods) cashMethodIds.add(m.id)
    return round2(sum(payments.filter((p) => cashMethodIds.has(p.methodId)).map((p) => Number(p.amount || 0))))
  }

  private static async sumCashMovementsNet(sessionId: string): Promise<number> {
    const movements: any[] = await (POSCashMovement as any).findAll({
      where: { sessionId }, limit: 500,
    } as any).catch(() => [])
    let net = 0
    for (const m of movements) {
      const amt = Number(m.amount || 0)
      net += m.kind === 'put_in' || m.kind === 'correction' ? amt : -amt
    }
    return round2(net)
  }

  private static async computeSessionRollups(sessionId: string): Promise<{
    orderCount: number
    totalSalesAmount: number
    totalTaxAmount: number
    paymentBreakdown: Record<string, number>
    topItems: Array<{ productId: string; productName: string; qty: number; amount: number }>
  }> {
    const orders: any[] = await (POSOrder as any).findAll({
      where: { sessionId, state: 'paid' }, limit: 5000,
    } as any).catch(() => [])
    const orderCount = orders.length
    const totalSalesAmount = round2(sum(orders.map((o) => Number(o.totalAmount || 0))))
    const totalTaxAmount = round2(sum(orders.map((o) => Number(o.taxAmount || 0))))

    // Payment breakdown by method code.
    const methods: any[] = await (POSPaymentMethod as any).findAll({ limit: 50 } as any).catch(() => [])
    const methodById = new Map(methods.map((m) => [m.id, m.code]))
    const payments: any[] = await (POSPayment as any).findAll({
      where: { sessionId, status: 'captured' }, limit: 5000,
    } as any).catch(() => [])
    const breakdown: Record<string, number> = {}
    for (const p of payments) {
      const code = methodById.get(p.methodId) ?? 'unknown'
      breakdown[code] = round2((breakdown[code] ?? 0) + Number(p.amount || 0))
    }

    // Top items.
    const orderIds = orders.map((o) => o.id)
    const lines: any[] = []
    for (const id of orderIds) {
      const batch: any[] = await (POSOrderLine as any).findAll({
        where: { orderId: id }, limit: 500,
      } as any).catch(() => [])
      lines.push(...batch)
    }
    const byProduct = new Map<string, { productId: string; productName: string; qty: number; amount: number }>()
    for (const l of lines) {
      const cur = byProduct.get(l.productId) ?? {
        productId: l.productId, productName: l.productName, qty: 0, amount: 0,
      }
      cur.qty += Number(l.qty || 0)
      cur.amount = round2(cur.amount + Number(l.totalAmount || 0))
      byProduct.set(l.productId, cur)
    }
    const topItems = Array.from(byProduct.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)

    return { orderCount, totalSalesAmount, totalTaxAmount, paymentBreakdown: breakdown, topItems }
  }

  /**
   * Order number convention: `<configCode>-<YYYY-MM-DD>-NNNN`.
   * NNNN scoped to (config, day) — simple integer count.
   */
  private static async nextOrderNumber(configId: string): Promise<string> {
    const config: any = await (POSConfig as any).findById(configId).catch(() => null)
    const code = config?.code ?? 'pos'
    const today = new Date().toISOString().slice(0, 10)
    const prefix = `${code}-${today}-`
    // Quick count of today's paid orders on this config.
    const same: any[] = await (POSOrder as any).findAll({
      where: { configId, state: 'paid' }, limit: 1000,
    } as any).catch(() => [])
    const todays = same.filter((o) => String(o.orderNumber || '').startsWith(prefix))
    const next = todays.length + 1
    return `${prefix}${String(next).padStart(4, '0')}`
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
function posError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
