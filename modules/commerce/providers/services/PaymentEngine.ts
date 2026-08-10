import { ModelRegistry, logger } from '@buildlish/core'
import { PaymentSession } from '../models/PaymentSession.model'
import { ProviderConfig } from '../models/ProviderConfig.model'
import { PaymentProviderRegistry } from '../registry/PaymentProviderRegistry'

/**
 * PaymentEngine — orchestrates the payment lifecycle for a cart.
 *
 * Storefront-facing flow:
 *   1. POST /store/carts/:id/payment/init { providerCode }
 *      → engine.initSession() creates PaymentSession + returns
 *        clientSecret/redirectUrl
 *   2. Client confirms with the provider (Stripe.js etc.)
 *   3. POST /store/carts/:id/payment/capture
 *      → engine.capture() flips session to captured + completes cart
 *   4. (Optional) POST /api/commerce/payment/webhooks/:provider
 *      → engine.handleWebhook() processes async provider callbacks
 *
 * Provider abstraction lives in PaymentProviderRegistry; engine
 * is the persistence layer + state-machine on top.
 */
export class PaymentEngine {
  static async initSession(input: { cartId: string; providerCode: string }): Promise<any> {
    const Cart: any = ModelRegistry.get('commerce_carts')
    const cart = await Cart?.findById(input.cartId).catch(() => null)
    if (!cart) throw paymentError('cart_not_found', 'Cart not found', 404)

    const provider = PaymentProviderRegistry.get(input.providerCode)
    if (!provider) throw paymentError('provider_not_registered', `Payment provider "${input.providerCode}" not registered`, 400)

    const ctx = await this.resolveContext(input.providerCode, cart.regionId)
    const descriptor = await provider.initSession(cart, ctx)

    const session = await (PaymentSession as any).create({
      cartId: cart.id,
      providerCode: input.providerCode,
      externalId: descriptor.id,
      status: descriptor.status,
      amount: descriptor.amount,
      currency: descriptor.currency,
      clientSecret: descriptor.clientSecret,
      redirectUrl: descriptor.redirectUrl,
      rawResponse: descriptor.rawResponse ?? null,
    })
    await Cart.update(cart.id, { paymentProviderCode: input.providerCode })
    return session
  }

  static async capture(input: { sessionId: string }): Promise<any> {
    const session: any = await (PaymentSession as any).findById(input.sessionId).catch(() => null)
    if (!session) throw paymentError('session_not_found', 'Payment session not found', 404)
    if (session.status === 'captured') return session

    const provider = PaymentProviderRegistry.get(session.providerCode)
    if (!provider) throw paymentError('provider_missing', 'Provider not loaded', 500)
    const ctx = await this.resolveContextByCart(session)

    const desc = await provider.capture(session, ctx)
    await (PaymentSession as any).update(session.id, {
      status: desc.status,
      externalId: desc.externalReference ?? session.externalId,
      capturedAt: desc.status === 'captured' ? new Date().toISOString() : null,
      rawResponse: desc.rawResponse ?? session.rawResponse,
    })
    return await (PaymentSession as any).findById(session.id)
  }

  static async refund(input: { sessionId: string; amount: number; reason?: string }): Promise<any> {
    const session: any = await (PaymentSession as any).findById(input.sessionId).catch(() => null)
    if (!session) throw paymentError('session_not_found', 'Payment session not found', 404)
    const provider = PaymentProviderRegistry.get(session.providerCode)
    if (!provider) throw paymentError('provider_missing', 'Provider not loaded', 500)
    const ctx = await this.resolveContextByCart(session)

    const desc = await provider.refund(session, input.amount, ctx)
    const refund: any = await (PaymentSession as any).create({
      cartId: session.cartId,
      salesOrderId: session.salesOrderId,
      providerCode: session.providerCode,
      externalId: `refund_${session.externalId}_${Date.now()}`,
      status: 'refunded',
      amount: -Math.abs(input.amount),
      currency: session.currency,
      parentSessionId: session.id,
      rawResponse: desc.rawResponse ?? null,
    })
    return refund
  }

  /**
   * Webhook entry point. Provider's `verifyWebhook` validates the
   * signature; the engine then maps to a session update.
   */
  static async handleWebhook(input: { providerCode: string; req: any }): Promise<{ ok: boolean }> {
    const provider = PaymentProviderRegistry.get(input.providerCode)
    if (!provider?.verifyWebhook) return { ok: false }

    // Find the FIRST config row for the provider — workspaces with
    // multiple regions per provider should partition by webhook
    // URL path/secret rather than try to deduce here.
    const cfgs: any[] = await (ProviderConfig as any).findAll({
      where: { kind: 'payment', providerCode: input.providerCode, isActive: true }, limit: 1,
    } as any).catch(() => [])
    const ctx = { config: cfgs?.[0]?.config ?? {} }

    let parsed
    try {
      parsed = await provider.verifyWebhook(input.req, ctx)
    } catch (err) {
      logger.warn?.(`[PaymentEngine] webhook verify threw: ${(err as any)?.message}`)
      return { ok: false }
    }
    if (!parsed) return { ok: false }

    const rows: any[] = await (PaymentSession as any).findAll({
      where: { providerCode: input.providerCode, externalId: parsed.sessionExternalId }, limit: 1,
    } as any).catch(() => [])
    const session = rows?.[0]
    if (!session) return { ok: true }  // unknown id — ignore safely

    await (PaymentSession as any).update(session.id, {
      status: parsed.status,
      capturedAt: parsed.status === 'captured' ? new Date().toISOString() : session.capturedAt,
      failedAt: parsed.status === 'failed' ? new Date().toISOString() : session.failedAt,
    })
    return { ok: true }
  }

  // ── internals ─────────────────────────────────────────────────

  private static async resolveContext(providerCode: string, regionId: string | null): Promise<{ config: Record<string, unknown>; region?: any }> {
    let config: Record<string, unknown> = {}
    let region: any = null
    if (regionId) {
      const Region: any = ModelRegistry.get('commerce_regions')
      region = await Region?.findById(regionId).catch(() => null)
      const rows: any[] = await (ProviderConfig as any).findAll({
        where: { kind: 'payment', providerCode, regionId }, limit: 1,
      } as any).catch(() => [])
      if (rows?.[0]?.config) config = rows[0].config
    }
    if (Object.keys(config).length === 0) {
      // Fall back to workspace-default config (regionId = null).
      const rows: any[] = await (ProviderConfig as any).findAll({
        where: { kind: 'payment', providerCode, isActive: true }, limit: 1,
      } as any).catch(() => [])
      if (rows?.[0]?.config) config = rows[0].config
    }
    return { config, region }
  }

  private static async resolveContextByCart(session: any): Promise<{ config: Record<string, unknown>; region?: any }> {
    const Cart: any = ModelRegistry.get('commerce_carts')
    const cart = session.cartId ? await Cart?.findById(session.cartId).catch(() => null) : null
    return await this.resolveContext(session.providerCode, cart?.regionId ?? null)
  }
}

function paymentError(code: string, message: string, httpStatus: number): Error & { code: string; httpStatus: number } {
  const e = new Error(message) as any
  e.code = code
  e.httpStatus = httpStatus
  return e
}
