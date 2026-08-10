import { ModelRegistry, logger } from '@buildlish/core'
import { Return } from '../models/Return.model'
import { ReturnLine } from '../models/ReturnLine.model'

/**
 * ReturnEngine — RMA state-machine actions.
 *
 * State transitions documented on Return.workflow; engine ENFORCES
 * them. Side-effects:
 *
 *   approve()  — generate rmaNumber + shipping label (when included)
 *   receive()  — inspect lines, restock resalable ones to inventory
 *   resolve()  — issue refund through original payment OR gift card
 *   reject()   — short-circuit with reason
 *
 * Inventory + payment integrations are soft — module works
 * without them, just doesn't perform the side effects.
 */
export class ReturnEngine {
  static async request(input: {
    salesOrderId: string
    customerId?: string
    customerEmail?: string
    customerNote?: string
    lines: Array<{
      salesOrderLineId?: string
      productId: string
      qty: number
      reasonCode?: string
      customerNote?: string
    }>
  }): Promise<{ rma: any; lines: any[] }> {
    if (!Array.isArray(input.lines) || input.lines.length === 0) {
      throw rmaError('no_lines', 'At least one line is required', 400)
    }
    const rma: any = await (Return as any).create({
      salesOrderId: input.salesOrderId,
      customerId: input.customerId,
      customerEmail: input.customerEmail,
      customerNote: input.customerNote,
      state: 'requested',
      refundDestination: 'original_payment',
    })

    const lines: any[] = []
    for (const l of input.lines) {
      // Snapshot productName from products if available.
      let name: string | undefined
      let code: string | undefined
      try {
        const Product: any = ModelRegistry.get('products')
        if (Product) {
          const p = await Product.findById(l.productId).catch(() => null)
          name = p?.name; code = p?.code
        }
      } catch { /* tolerate */ }
      const line = await (ReturnLine as any).create({
        returnId: rma.id,
        salesOrderLineId: l.salesOrderLineId,
        productId: l.productId,
        productName: name,
        productCode: code,
        qtyRequested: l.qty,
        reasonCode: l.reasonCode,
        customerNote: l.customerNote,
        condition: 'pending',
      })
      lines.push(line)
    }
    return { rma, lines }
  }

  static async approve(input: {
    returnId: string
    approvedBy?: string
    issueLabel?: boolean
  }): Promise<any> {
    const rma: any = await (Return as any).findById(input.returnId).catch(() => null)
    if (!rma) throw rmaError('rma_not_found', 'RMA not found', 404)
    if (rma.state !== 'requested') throw rmaError('bad_state', `Cannot approve in state ${rma.state}`, 409)

    const rmaNumber = await this.nextRmaNumber()
    let labelUrl: string | undefined
    let trackingNumber: string | undefined

    if (input.issueLabel) {
      try {
        // @ts-ignore — optional dep
        const providers = await import('@buildlish/module-commerce-providers').catch(() => null)
        const ShippingProviderRegistry = (providers as any)?.ShippingProviderRegistry
        const all = ShippingProviderRegistry?.all?.() ?? []
        if (all.length > 0) {
          // Use first available provider for return label; merchant
          // can refine later via a routing rule.
          const provider = all[0]
          const label = await provider.createLabel(rma, 'return', { config: {} }).catch(() => null)
          if (label) {
            labelUrl = label.labelUrl
            trackingNumber = label.trackingNumber
          }
        }
      } catch { /* tolerate */ }
    }

    await (Return as any).update(rma.id, {
      state: 'approved',
      rmaNumber,
      approvedAt: new Date().toISOString(),
      approvedBy: input.approvedBy,
      returnLabelUrl: labelUrl,
      returnTrackingNumber: trackingNumber,
    })
    return await (Return as any).findById(rma.id)
  }

  static async reject(input: { returnId: string; reason: string; rejectedBy?: string }): Promise<any> {
    const rma: any = await (Return as any).findById(input.returnId).catch(() => null)
    if (!rma) throw rmaError('rma_not_found', 'RMA not found', 404)
    if (!['requested', 'approved'].includes(rma.state)) {
      throw rmaError('bad_state', `Cannot reject in state ${rma.state}`, 409)
    }
    await (Return as any).update(rma.id, {
      state: 'rejected',
      internalNote: input.reason,
    })
    return await (Return as any).findById(rma.id)
  }

  /**
   * Record receipt of returned items. Per-line condition decides
   * what gets restocked vs written off. `refundCalculated` rolls
   * to the parent Return's `refundAmount`.
   */
  static async receive(input: {
    returnId: string
    receivedBy?: string
    lineInspections: Array<{
      lineId: string
      qtyReceived: number
      condition: 'resalable' | 'damaged' | 'missing' | 'wrong_item'
      conditionNote?: string
      refundAmount: number
    }>
  }): Promise<any> {
    const rma: any = await (Return as any).findById(input.returnId).catch(() => null)
    if (!rma) throw rmaError('rma_not_found', 'RMA not found', 404)
    if (rma.state !== 'approved') throw rmaError('bad_state', `Cannot receive in state ${rma.state}`, 409)

    let totalRefund = 0
    let restockedAny = false
    let allFullyReceived = true

    for (const ins of input.lineInspections) {
      const line: any = await (ReturnLine as any).findById(ins.lineId).catch(() => null)
      if (!line || line.returnId !== rma.id) continue
      const restock = ins.condition === 'resalable' && ins.qtyReceived > 0
      await (ReturnLine as any).update(line.id, {
        qtyReceived: ins.qtyReceived,
        condition: ins.condition,
        conditionNote: ins.conditionNote,
        refundAmount: ins.refundAmount,
        restocked: restock,
        restockedQty: restock ? ins.qtyReceived : 0,
        restockedAt: restock ? new Date().toISOString() : null,
      })
      totalRefund += Number(ins.refundAmount || 0)
      if (restock) {
        restockedAny = true
        await this.tryRestock(line.productId, ins.qtyReceived).catch(() => null)
      }
      if (Number(ins.qtyReceived) < Number(line.qtyRequested)) {
        allFullyReceived = false
      }
    }

    await (Return as any).update(rma.id, {
      state: 'received',
      receivedAt: new Date().toISOString(),
      receivedBy: input.receivedBy,
      refundAmount: round2(totalRefund),
    })
    return await (Return as any).findById(rma.id)
  }

  /**
   * Resolve = issue the refund. Three paths:
   *   • original_payment — refund through the original PaymentSession
   *   • gift_card        — mint a new GiftCard with the refund amount
   *   • manual           — record only; merchant pays out of band
   */
  static async resolve(input: {
    returnId: string
    resolvedBy?: string
    refundDestination?: 'original_payment' | 'gift_card' | 'manual'
  }): Promise<any> {
    const rma: any = await (Return as any).findById(input.returnId).catch(() => null)
    if (!rma) throw rmaError('rma_not_found', 'RMA not found', 404)
    if (rma.state !== 'received') throw rmaError('bad_state', `Cannot resolve in state ${rma.state}`, 409)

    const destination = input.refundDestination ?? rma.refundDestination ?? 'original_payment'
    const amount = Number(rma.refundAmount ?? 0)
    let giftCardId: string | undefined

    if (amount > 0) {
      if (destination === 'original_payment') {
        await this.tryOriginalPaymentRefund(rma, amount).catch((err) =>
          logger.warn?.(`[ReturnEngine] original payment refund failed: ${err?.message}`),
        )
      } else if (destination === 'gift_card') {
        try {
          // @ts-ignore — optional dep
          const gc = await import('@buildlish/module-commerce-gift-cards').catch(() => null)
          if (gc) {
            const { GiftCardEngine } = gc as any
            const card = await GiftCardEngine.issue({
              amount,
              currency: rma.refundCurrency || 'USD',
              recipientCustomerId: rma.customerId,
              recipientEmail: rma.customerEmail,
              message: `Refund for RMA ${rma.rmaNumber}`,
            })
            giftCardId = card.id
          }
        } catch { /* tolerate */ }
      }
      // manual = no side effect
    }

    await (Return as any).update(rma.id, {
      state: 'resolved',
      resolvedAt: new Date().toISOString(),
      resolvedBy: input.resolvedBy,
      refundDestination: destination,
      refundGiftCardId: giftCardId,
      refundedAt: new Date().toISOString(),
    })
    return await (Return as any).findById(rma.id)
  }

  // ── internals ─────────────────────────────────────────────────

  private static async nextRmaNumber(): Promise<string> {
    const today = new Date().toISOString().slice(0, 10)
    const prefix = `RMA-${today}-`
    const sameDay: any[] = await (Return as any).findAll({
      where: { state: 'approved' }, limit: 5000,
    } as any).catch(() => [])
    const todays = sameDay.filter((r) => String(r.rmaNumber || '').startsWith(prefix))
    return `${prefix}${String(todays.length + 1).padStart(4, '0')}`
  }

  private static async tryRestock(productId: string, qty: number): Promise<void> {
    const Inventory: any =
      ModelRegistry.get('inv_stock_levels') ??
      ModelRegistry.get('stock_quants') ??
      ModelRegistry.get('inventory_levels')
    if (!Inventory) return
    const schema = Inventory?.schema ?? {}
    const qtyField = 'qtyOnHand' in schema ? 'qtyOnHand'
      : 'quantity' in schema ? 'quantity'
      : 'available' in schema ? 'available'
      : null
    if (!qtyField) return
    const rows: any[] = await Inventory.findAll({ where: { productId }, limit: 1 }).catch(() => [])
    if (Array.isArray(rows) && rows.length > 0) {
      await Inventory.update(rows[0].id, { [qtyField]: Number(rows[0][qtyField] ?? 0) + Number(qty) }).catch(() => null)
    }
  }

  private static async tryOriginalPaymentRefund(rma: any, amount: number): Promise<void> {
    // Find the cart's original payment session via sales order or
    // cart id. PaymentEngine handles the provider call.
    try {
      // @ts-ignore — optional dep
      const providers = await import('@buildlish/module-commerce-providers').catch(() => null)
      const PaymentEngine = (providers as any)?.PaymentEngine
      if (!PaymentEngine) return
      const PaymentSession: any = ModelRegistry.get('commerce_payment_sessions')
      const rows: any[] = await PaymentSession.findAll({
        where: { salesOrderId: rma.salesOrderId, status: 'captured' }, limit: 1,
      }).catch(() => [])
      if (Array.isArray(rows) && rows.length > 0) {
        await PaymentEngine.refund({ sessionId: rows[0].id, amount, reason: rma.rmaNumber })
      }
    } catch (err: any) {
      logger.warn?.(`[ReturnEngine] payment refund attempt failed: ${err?.message || err}`)
    }
  }
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function rmaError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
