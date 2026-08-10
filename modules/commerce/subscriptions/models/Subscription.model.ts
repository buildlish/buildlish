import { BaseModel, Model } from '@buildlish/core'

/**
 * Subscription — one customer's live instance of a plan.
 *
 * Lifecycle: `trialing` → `active` → `past_due` (failed payment)
 *            → `cancelled` | `paused` | `ended`.
 *
 * `nextBillingAt` drives the cycle engine. On each tick the
 * engine picks subscriptions whose `nextBillingAt <= now`,
 * creates a cart from the plan, charges, advances `nextBillingAt`
 * by intervalUnit × intervalCount.
 *
 * Dunning: failed payments leave the subscription `past_due`. The
 * cycle engine retries with exponential backoff for 4 attempts;
 * after that it transitions to `cancelled`.
 */
@Model({
  tableName: 'commerce_subscriptions',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A customer\'s live subscription to a plan.',
    module: 'commerce.subscriptions',
    summaryFields: ['planCode', 'state', 'nextBillingAt', 'currentCycle'],
  },
  workflow: {
    field: 'state',
    states: {
      trialing:  { label: 'Trialing',  sequence: 10, color: '#0EA5E9' },
      active:    { label: 'Active',    sequence: 20, color: '#10B981' },
      past_due:  { label: 'Past due',  sequence: 30, color: '#F59E0B' },
      paused:    { label: 'Paused',    sequence: 40, color: '#94A3B8' },
      cancelled: { label: 'Cancelled', sequence: 50, color: '#EF4444' },
      ended:     { label: 'Ended',     sequence: 60, color: '#64748B' },
    },
    transitions: [
      { from: 'trialing',  to: 'active' },
      { from: 'trialing',  to: 'cancelled' },
      { from: 'active',    to: 'past_due' },
      { from: 'active',    to: 'paused' },
      { from: 'active',    to: 'cancelled' },
      { from: 'past_due',  to: 'active' },        // recovered
      { from: 'past_due',  to: 'cancelled' },     // dunning exhausted
      { from: 'paused',    to: 'active' },
      { from: 'paused',    to: 'cancelled' },
      { from: 'active',    to: 'ended' },          // maxCycles hit
    ],
  },
})
export class Subscription extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_subscription_plans', onDelete: 'RESTRICT' },
    },
    planCode: { type: 'string', length: 100 },  // denorm

    customerId: { type: 'uuid', required: true },

    state: {
      type: 'enum',
      enumName: 'commerce_subscription_state',
      enum: ['trialing', 'active', 'past_due', 'paused', 'cancelled', 'ended'],
      default: 'active',
    },

    /** Channel + region anchor — same as Cart. */
    channelCode: { type: 'string', length: 100 },
    regionId: { type: 'uuid' },
    currency: { type: 'string', length: 8 },

    /** Saved payment-method reference (Stripe payment_method id,
     *  manual tab, etc.). */
    paymentProviderCode: { type: 'string', length: 100 },
    paymentMethodReference: { type: 'string', length: 250 },

    /** Address used for each cycle's order. */
    shippingAddressId: { type: 'uuid' },

    /** Cycle counter. Capped by SubscriptionPlan.maxCycles. */
    currentCycle: { type: 'integer', default: 0 },
    /** When the next charge runs. */
    nextBillingAt: { type: 'datetime' },
    /** When the trial ends (if started in trial). */
    trialEndsAt: { type: 'datetime' },

    /** Dunning state. */
    failedAttempts: { type: 'integer', default: 0 },
    lastAttemptAt: { type: 'datetime' },

    /** When the customer asked to cancel — used by end_of_cycle
     *  policy to defer the actual state flip. */
    cancelRequestedAt: { type: 'datetime' },
    cancelEffectiveAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['planId'] },
    { columns: ['customerId'] },
    { columns: ['state'] },
    { columns: ['nextBillingAt'] },
    { columns: ['state', 'nextBillingAt'] },
  ]
}
