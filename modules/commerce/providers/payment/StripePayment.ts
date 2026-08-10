import type { PaymentProvider, PaymentProviderContext, PaymentSessionDescriptor } from '../registry/PaymentProviderRegistry'
import * as crypto from 'crypto'

/**
 * StripePayment — Stripe Payment Intent provider.
 *
 * Uses Stripe's REST API directly (no SDK dep at this layer so
 * workspaces aren't forced to install the SDK if they don't use
 * Stripe). Two-leg authorize → capture is supported but we
 * default to automatic capture (the most common storefront
 * pattern).
 *
 * Required `config` keys per region:
 *   • secretKey       — Stripe secret API key (sk_live_… / sk_test_…)
 *   • publishableKey  — sent back to the storefront for Stripe.js
 *   • webhookSecret   — for verifying the X-Stripe-Signature header
 *
 * `verifyWebhook` uses Stripe's documented v1 + timestamp scheme
 * to validate the signature without taking a dep on `stripe`.
 */
export const StripePayment: PaymentProvider = {
  code: 'stripe',
  displayName: 'Stripe',
  supports: ['online', 'both'],
  icon: 'credit-card',

  async initSession(cart, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor> {
    const cfg = ctx.config as { secretKey?: string; publishableKey?: string }
    if (!cfg.secretKey) {
      throw new Error('Stripe: missing config.secretKey')
    }
    const amountCents = Math.round(Number(cart.totalAmount ?? 0) * 100)
    const body = new URLSearchParams({
      amount: String(amountCents),
      currency: String(cart.currencyCode || 'usd').toLowerCase(),
      'automatic_payment_methods[enabled]': 'true',
      'metadata[cart_id]': cart.id,
      'metadata[buildlish_cart_token]': cart.sessionToken || '',
    })
    const res = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Stripe init failed: HTTP ${res.status} ${text.slice(0, 200)}`)
    }
    const intent = await res.json() as any
    return {
      id: intent.id,
      status: 'pending',
      amount: amountCents / 100,
      currency: cart.currencyCode || 'USD',
      clientSecret: intent.client_secret,
      rawResponse: intent,
    }
  },

  async authorize(session): Promise<PaymentSessionDescriptor> {
    // Stripe authorizes via Stripe.js / Elements client-side; the
    // server-side authorize step is a no-op here. The storefront
    // calls /store/carts/complete once the client confirms.
    return { ...session, status: 'authorized' }
  },

  async capture(session, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor> {
    const cfg = ctx.config as { secretKey?: string }
    if (!cfg.secretKey) throw new Error('Stripe: missing config.secretKey')
    // Automatic capture mode — Stripe captured at confirm time.
    // Re-fetch to double-check status before flipping to captured.
    const res = await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(session.id)}`, {
      headers: { Authorization: `Bearer ${cfg.secretKey}` },
    })
    if (!res.ok) throw new Error(`Stripe capture-status fetch failed: HTTP ${res.status}`)
    const intent = await res.json() as any
    return {
      ...session,
      status: intent.status === 'succeeded' ? 'captured' : intent.status === 'requires_capture' ? 'authorized' : 'pending',
      externalReference: intent.charges?.data?.[0]?.id || intent.id,
      rawResponse: intent,
    }
  },

  async refund(session, amount, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor> {
    const cfg = ctx.config as { secretKey?: string }
    if (!cfg.secretKey) throw new Error('Stripe: missing config.secretKey')
    const res = await fetch('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        payment_intent: session.id,
        amount: String(Math.round(Math.abs(amount) * 100)),
      }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Stripe refund failed: HTTP ${res.status} ${text.slice(0, 200)}`)
    }
    return { ...session, status: 'refunded', amount: -Math.abs(amount) }
  },

  async status(session, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor> {
    const cfg = ctx.config as { secretKey?: string }
    if (!cfg.secretKey) return session
    const res = await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(session.id)}`, {
      headers: { Authorization: `Bearer ${cfg.secretKey}` },
    })
    if (!res.ok) return session
    const intent = await res.json() as any
    const status: PaymentSessionDescriptor['status'] =
      intent.status === 'succeeded' ? 'captured'
      : intent.status === 'requires_capture' ? 'authorized'
      : intent.status === 'requires_payment_method' || intent.status === 'requires_action' ? 'pending'
      : intent.status === 'canceled' ? 'cancelled'
      : 'pending'
    return { ...session, status, rawResponse: intent }
  },

  async verifyWebhook(req, ctx: PaymentProviderContext) {
    const cfg = ctx.config as { webhookSecret?: string }
    if (!cfg.webhookSecret) return null
    const sigHeader = String(req.headers?.['stripe-signature'] || '')
    if (!sigHeader) return null
    const rawBody = (req as any).rawBody ?? JSON.stringify(req.body ?? {})
    if (!verifyStripeSignature(sigHeader, cfg.webhookSecret, rawBody)) return null

    const body = req.body ?? {}
    const intent = body?.data?.object
    if (!intent?.id) return null
    const status: PaymentSessionDescriptor['status'] =
      intent.status === 'succeeded' ? 'captured'
      : intent.status === 'requires_capture' ? 'authorized'
      : intent.status === 'canceled' ? 'cancelled'
      : intent.status === 'requires_payment_method' && body.type === 'payment_intent.payment_failed' ? 'failed'
      : 'pending'
    return {
      event: body.type,
      sessionExternalId: intent.id,
      status,
    }
  },
}

/**
 * Verify Stripe's `Stripe-Signature` header. Format:
 *   t=<timestamp>,v1=<hex>,v0=<deprecated>
 * Expected = HMAC-SHA256(secret, `${timestamp}.${rawBody}`).
 * Tolerates 5-min clock skew like the Stripe docs recommend.
 */
function verifyStripeSignature(header: string, secret: string, rawBody: string): boolean {
  try {
    const parts = header.split(',').map((s) => s.trim())
    const tPart = parts.find((p) => p.startsWith('t='))
    const vPart = parts.find((p) => p.startsWith('v1='))
    if (!tPart || !vPart) return false
    const timestamp = tPart.slice(2)
    const signature = vPart.slice(3)
    const tNum = Number(timestamp)
    if (Number.isNaN(tNum)) return false
    if (Math.abs(Math.floor(Date.now() / 1000) - tNum) > 300) return false  // 5-min skew
    const computed = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')
    if (computed.length !== signature.length) return false
    return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(signature, 'hex'))
  } catch {
    return false
  }
}
