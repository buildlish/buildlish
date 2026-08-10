/**
 * PaymentProviderRegistry — the seam between the cart and any
 * money-mover (Stripe, HyperPay, PayTabs, Stripe Terminal, manual).
 *
 * Every provider implements the same 5-method interface:
 *
 *   1. initSession(cart)    — create a Stripe PaymentIntent /
 *                              HyperPay checkout, return a client
 *                              secret + redirect URL the storefront
 *                              uses to collect the actual card data
 *   2. authorize(session)   — capture the user's intent to pay
 *                              (3DS challenge etc.); returns updated
 *                              session
 *   3. capture(session)     — pull funds. For "auto" providers this
 *                              is a no-op (capture happens at
 *                              authorize); for "manual capture"
 *                              providers (shipping later) this is
 *                              the second leg
 *   4. refund(session,amt)  — partial or full
 *   5. status(session)      — provider-side state
 *
 * Plus optional `verifyWebhook(req)` for callback-driven
 * providers (Stripe events).
 *
 * Workspace customers register additional providers from their
 * own modules — same shape as Discuss adapters.
 */

import type { Cart } from '@buildlish/module-commerce-cart'

export interface PaymentSessionDescriptor {
  id: string                            // provider-side id
  status: 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'cancelled'
  amount: number
  currency: string
  /** Client-side handles for the storefront to render. */
  clientSecret?: string
  redirectUrl?: string
  /** What we report back to the cart on capture. */
  externalReference?: string
  rawResponse?: unknown
}

export interface PaymentProviderContext {
  config: Record<string, unknown>       // from CommerceProviderConfig.config
  region?: any
}

export interface PaymentProvider {
  /** Stable code — must match what regions reference. */
  code: string
  /** Display name for the storefront payment-method picker. */
  displayName: string
  /** Channel kinds this provider supports — online / pos / both. */
  supports: Array<'online' | 'pos' | 'both' | 'b2b'>
  /** Lucide icon hint for the picker. */
  icon?: string

  initSession(cart: any, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor>
  authorize(session: any, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor>
  capture(session: any, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor>
  refund(session: any, amount: number, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor>
  status(session: any, ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor>

  /** Webhook handler — verifies signature + maps to internal state. */
  verifyWebhook?(req: any, ctx: PaymentProviderContext): Promise<{ event: string; sessionExternalId: string; status: PaymentSessionDescriptor['status'] } | null>
}

class Registry {
  private byCode = new Map<string, PaymentProvider>()

  register(provider: PaymentProvider): void {
    const existing = this.byCode.get(provider.code)
    if (existing) {
      // Same code, same supports list = idempotent re-register
      // on hot reload. Loud only when something actually changed.
      const sameShape = existing.displayName === provider.displayName
        && JSON.stringify(existing.supports) === JSON.stringify(provider.supports)
      if (!sameShape) {
        // eslint-disable-next-line no-console
        console.warn(`[PaymentProviderRegistry] re-registering "${provider.code}" with new shape — last write wins`)
      }
    }
    this.byCode.set(provider.code, provider)
  }

  get(code: string): PaymentProvider | null {
    return this.byCode.get(code) ?? null
  }

  all(): PaymentProvider[] {
    return Array.from(this.byCode.values())
  }

  forChannel(kind: 'online' | 'pos' | 'b2b'): PaymentProvider[] {
    return this.all().filter((p) => p.supports.includes(kind) || p.supports.includes('both'))
  }
}

export const PaymentProviderRegistry = new Registry()
