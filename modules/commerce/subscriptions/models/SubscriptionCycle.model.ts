import { BaseModel, Model } from '@buildlish/core'

/**
 * SubscriptionCycle — one billing cycle execution.
 *
 * Append-only; one row per (subscription, cycleIndex). Holds:
 *   • Which order was created
 *   • Which payment session attempted
 *   • Final outcome
 *
 * Lets the customer portal show "show me my cycle history" and
 * powers the dunning logic ("we failed your last 3 cycles").
 */
@Model({
  tableName: 'commerce_subscription_cycles',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class SubscriptionCycle extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    subscriptionId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_subscriptions', onDelete: 'CASCADE' },
    },
    cycleIndex: { type: 'integer', required: true },

    /** When the billing was scheduled. */
    scheduledFor: { type: 'datetime', required: true },
    /** When the engine actually attempted it. */
    attemptedAt: { type: 'datetime' },

    /** Sales-order created for this cycle. */
    salesOrderId: { type: 'uuid' },
    /** Payment session attempted. */
    paymentSessionId: { type: 'uuid' },

    status: {
      type: 'enum',
      enumName: 'commerce_subscription_cycle_status',
      enum: ['pending', 'succeeded', 'failed', 'skipped'],
      default: 'pending',
    },

    amount: { type: 'decimal', precision: 14, scale: 2 },
    currency: { type: 'string', length: 8 },

    failureReason: { type: 'text' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['subscriptionId', 'cycleIndex'], unique: true },
    { columns: ['subscriptionId'] },
    { columns: ['status'] },
    { columns: ['scheduledFor'] },
  ]
}
