import { logger, ModelRegistry } from '@buildlish/core'
import { SubscriptionPlan } from '../models/SubscriptionPlan.model'
import { Subscription } from '../models/Subscription.model'
import { SubscriptionCycle } from '../models/SubscriptionCycle.model'

/**
 * SubscriptionEngine — the public surface + cycle ticker.
 *
 *   subscribe()   — customer signs up for a plan
 *   cancel()      — cancel per plan policy
 *   pause/resume()
 *   tick()        — cron-runnable; processes due cycles
 *
 * Each cycle creates a synthetic Cart, runs through cart conversion,
 * triggers payment via the saved providerCode, records the result
 * on a SubscriptionCycle row.
 */
export class SubscriptionEngine {
  static async subscribe(input: {
    planCode: string
    customerId: string
    channelCode?: string
    regionId?: string
    paymentProviderCode?: string
    paymentMethodReference?: string
    shippingAddressId?: string
  }): Promise<any> {
    const plan: any = await this.resolvePlan(input.planCode)
    if (!plan) throw subError('plan_not_found', 'Plan not found', 404)
    if (!plan.isActive) throw subError('plan_inactive', 'Plan is not active', 400)

    const now = new Date()
    const trialEnd = plan.trialDays > 0 ? new Date(now.getTime() + plan.trialDays * 86_400_000) : null
    const nextBillingAt = trialEnd ?? this.advance(now, plan.intervalUnit, plan.intervalCount)

    return await (Subscription as any).create({
      planId: plan.id,
      planCode: plan.code,
      customerId: input.customerId,
      state: trialEnd ? 'trialing' : 'active',
      channelCode: input.channelCode,
      regionId: input.regionId,
      currency: plan.currency,
      paymentProviderCode: input.paymentProviderCode,
      paymentMethodReference: input.paymentMethodReference,
      shippingAddressId: input.shippingAddressId,
      currentCycle: 0,
      nextBillingAt: nextBillingAt.toISOString(),
      trialEndsAt: trialEnd?.toISOString(),
    })
  }

  static async cancel(input: { subscriptionId: string; reason?: string }): Promise<any> {
    const sub: any = await (Subscription as any).findById(input.subscriptionId).catch(() => null)
    if (!sub) throw subError('not_found', 'Subscription not found', 404)
    if (sub.state === 'cancelled' || sub.state === 'ended') return sub
    const plan = await this.resolvePlan(sub.planCode)
    const policy = plan?.cancellationPolicy ?? 'end_of_cycle'

    const now = new Date().toISOString()
    if (policy === 'immediate') {
      await (Subscription as any).update(sub.id, {
        state: 'cancelled',
        cancelRequestedAt: now,
        cancelEffectiveAt: now,
      })
    } else if (policy === 'end_of_cycle') {
      await (Subscription as any).update(sub.id, {
        cancelRequestedAt: now,
        cancelEffectiveAt: sub.nextBillingAt,
      })
    }
    return await (Subscription as any).findById(sub.id)
  }

  static async pause(input: { subscriptionId: string }): Promise<any> {
    const sub: any = await (Subscription as any).findById(input.subscriptionId).catch(() => null)
    if (!sub) throw subError('not_found', 'Subscription not found', 404)
    if (!['active', 'trialing'].includes(sub.state)) throw subError('bad_state', `Cannot pause from ${sub.state}`, 409)
    await (Subscription as any).update(sub.id, { state: 'paused' })
    return await (Subscription as any).findById(sub.id)
  }

  static async resume(input: { subscriptionId: string }): Promise<any> {
    const sub: any = await (Subscription as any).findById(input.subscriptionId).catch(() => null)
    if (!sub) throw subError('not_found', 'Subscription not found', 404)
    if (sub.state !== 'paused') throw subError('bad_state', `Cannot resume from ${sub.state}`, 409)
    // Reschedule next billing to "now" so charging resumes promptly.
    await (Subscription as any).update(sub.id, {
      state: 'active',
      nextBillingAt: new Date().toISOString(),
    })
    return await (Subscription as any).findById(sub.id)
  }

  /**
   * Periodic tick — cron at 5-min interval is fine. Processes
   * every due subscription up to `limit`. Failures don't abort
   * the batch; per-subscription errors land on the cycle row.
   */
  static async tick(opts: { limit?: number } = {}): Promise<{ processed: number; succeeded: number; failed: number }> {
    const limit = opts.limit ?? 200
    const now = new Date().toISOString()
    const rows: any[] = await (Subscription as any).findAll({
      where: { state: 'active' }, limit,
    } as any).catch(() => [])
    const due = rows.filter((s) => s.nextBillingAt && s.nextBillingAt <= now)
    let succeeded = 0, failed = 0
    for (const sub of due) {
      try {
        await this.runCycle(sub)
        succeeded++
      } catch (err) {
        logger.warn?.(`[SubscriptionEngine] cycle ${sub.id} failed: ${(err as any)?.message}`)
        failed++
      }
    }
    return { processed: due.length, succeeded, failed }
  }

  // ── internals ─────────────────────────────────────────────────

  private static async runCycle(sub: any): Promise<void> {
    const plan = await this.resolvePlan(sub.planCode)
    if (!plan) throw new Error('plan missing')

    // Check max-cycles cap.
    if (plan.maxCycles != null && sub.currentCycle >= plan.maxCycles) {
      await (Subscription as any).update(sub.id, { state: 'ended' })
      return
    }

    const cycleIndex = (sub.currentCycle ?? 0) + 1
    const cycle: any = await (SubscriptionCycle as any).create({
      subscriptionId: sub.id,
      cycleIndex,
      scheduledFor: sub.nextBillingAt,
      attemptedAt: new Date().toISOString(),
      amount: plan.price,
      currency: plan.currency,
      status: 'pending',
    })

    // Create a cart for the cycle.
    let salesOrderId: string | null = null
    let paymentSessionId: string | null = null
    let cycleStatus: 'succeeded' | 'failed' = 'failed'
    let failureReason: string | undefined

    try {
      // @ts-ignore — optional dep
      const cartMod = await import('@buildlish/module-commerce-cart').catch(() => null)
      const { CartEngine } = (cartMod as any) || {}
      if (!CartEngine) throw new Error('commerce.cart not loaded')

      const cart = await CartEngine.resolveOrCreate({
        channelCode: sub.channelCode || 'online_main',
        regionCode: undefined,           // CartEngine falls back to channel default
        customerId: sub.customerId,
      })
      for (const line of (plan.lines || [])) {
        await CartEngine.addLine({ cartId: cart.id, productId: line.productId, qty: line.qty || 1 })
      }
      await CartEngine.startCheckout(cart.id)

      // Charge via the saved payment method.
      if (sub.paymentProviderCode) {
        // @ts-ignore — optional dep
        const providers = await import('@buildlish/module-commerce-providers').catch(() => null)
        const { PaymentEngine } = (providers as any) || {}
        if (PaymentEngine) {
          const session = await PaymentEngine.initSession({
            cartId: cart.id, providerCode: sub.paymentProviderCode,
          })
          paymentSessionId = session.id
          await PaymentEngine.capture({ sessionId: session.id })
        }
      }

      const result = await CartEngine.convertToOrder(cart.id, {
        paymentProviderCode: sub.paymentProviderCode,
      })
      salesOrderId = result.salesOrderId
      cycleStatus = 'succeeded'
    } catch (err: any) {
      failureReason = err?.message || String(err)
    }

    await (SubscriptionCycle as any).update(cycle.id, {
      status: cycleStatus,
      salesOrderId,
      paymentSessionId,
      failureReason,
    })

    if (cycleStatus === 'succeeded') {
      const next = this.advance(new Date(), plan.intervalUnit, plan.intervalCount)
      await (Subscription as any).update(sub.id, {
        currentCycle: cycleIndex,
        nextBillingAt: next.toISOString(),
        failedAttempts: 0,
        lastAttemptAt: new Date().toISOString(),
      })

      // Honour deferred cancel.
      if (sub.cancelEffectiveAt && sub.cancelEffectiveAt <= new Date().toISOString()) {
        await (Subscription as any).update(sub.id, { state: 'cancelled' })
      }
    } else {
      // Dunning: 4 retries with exponential backoff (1h, 6h, 24h, 72h).
      const attempts = (sub.failedAttempts || 0) + 1
      const backoffHours = [1, 6, 24, 72]
      if (attempts > backoffHours.length) {
        await (Subscription as any).update(sub.id, {
          state: 'cancelled',
          failedAttempts: attempts,
          lastAttemptAt: new Date().toISOString(),
        })
      } else {
        const retryAt = new Date(Date.now() + backoffHours[attempts - 1] * 3_600_000)
        await (Subscription as any).update(sub.id, {
          state: 'past_due',
          failedAttempts: attempts,
          lastAttemptAt: new Date().toISOString(),
          nextBillingAt: retryAt.toISOString(),
        })
      }
    }
  }

  private static async resolvePlan(codeOrId: string): Promise<any | null> {
    if (!codeOrId) return null
    if (/^[0-9a-f-]{36}$/.test(codeOrId)) {
      return await (SubscriptionPlan as any).findById(codeOrId).catch(() => null)
    }
    const rows: any[] = await (SubscriptionPlan as any).findAll({
      where: { code: codeOrId }, limit: 1,
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  private static advance(from: Date, unit: string, count: number): Date {
    const d = new Date(from.getTime())
    if (unit === 'day') d.setDate(d.getDate() + count)
    else if (unit === 'week') d.setDate(d.getDate() + 7 * count)
    else if (unit === 'month') d.setMonth(d.getMonth() + count)
    else if (unit === 'year') d.setFullYear(d.getFullYear() + count)
    return d
  }
}

function subError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
