import type { PaymentProvider, PaymentProviderContext, PaymentSessionDescriptor } from '../registry/PaymentProviderRegistry'

/**
 * ManualPayment — the built-in default. Operator marks the cart
 * "paid" out of band (cash, bank transfer, COD). Lets every
 * Buildlish workspace run a checkout without configuring a real
 * gateway first — same role as the `internal` channel adapter
 * plays for Discuss.
 *
 * No external calls. initSession returns a synthetic external id;
 * authorize/capture are no-ops that flip the status straight to
 * captured. Refund just changes the status — the actual money
 * movement happens out of band.
 */
export const ManualPayment: PaymentProvider = {
  code: 'manual',
  displayName: 'Manual / cash on delivery',
  supports: ['online', 'pos', 'b2b', 'both'],
  icon: 'banknote',

  async initSession(cart, _ctx: PaymentProviderContext): Promise<PaymentSessionDescriptor> {
    return {
      id: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      status: 'pending',
      amount: Number(cart.totalAmount ?? 0),
      currency: cart.currencyCode || 'USD',
    }
  },

  async authorize(session): Promise<PaymentSessionDescriptor> {
    return { ...session, status: 'authorized' }
  },

  async capture(session): Promise<PaymentSessionDescriptor> {
    return { ...session, status: 'captured', externalReference: session.id }
  },

  async refund(session, amount): Promise<PaymentSessionDescriptor> {
    return { ...session, status: 'refunded', amount: -Math.abs(amount) }
  },

  async status(session): Promise<PaymentSessionDescriptor> {
    return session
  },
}
