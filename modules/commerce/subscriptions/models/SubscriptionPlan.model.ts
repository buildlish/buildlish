import { BaseModel, Model } from '@buildlish/core'

/**
 * SubscriptionPlan — the merchant-authored recipe.
 *
 *   • Which products + qty per cycle
 *   • Cycle interval (weekly / monthly / yearly)
 *   • Free trial + promotional first-cycle price
 *   • Cancellation policy
 *
 * Plans are listed on the storefront like products. A shopper
 * subscribes → a Subscription row gets created from the plan.
 * Plan + Subscription split mirrors Stripe Products + Subscriptions
 * exactly so customers familiar with the SaaS billing model don't
 * have to relearn it.
 */
@Model({
  tableName: 'commerce_subscription_plans',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A recurring purchase recipe — cycle interval, products, pricing.',
    module: 'commerce.subscriptions',
    nameField: 'name',
    summaryFields: ['code', 'intervalUnit', 'intervalCount', 'price', 'currency', 'isActive'],
  },
})
export class SubscriptionPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 200, required: true },
    description: { type: 'text' },

    /** Cycle interval. */
    intervalUnit: {
      type: 'enum',
      enumName: 'commerce_subscription_interval_unit',
      enum: ['day', 'week', 'month', 'year'],
      required: true,
    },
    intervalCount: { type: 'integer', default: 1 },

    /** Per-cycle price. Tax applied like a normal cart line via
     *  the cycle's region. */
    price: { type: 'decimal', precision: 14, scale: 2, required: true },
    currency: { type: 'string', length: 8, required: true },

    /** Trial period — first cycle skipped (or discounted via
     *  `trialPrice`). */
    trialDays: { type: 'integer', default: 0 },
    trialPrice: { type: 'decimal', precision: 14, scale: 2 },

    /** Cycle product line-up. Array of { productId, qty }. */
    lines: { type: 'jsonb' },

    /** How many cycles run before auto-cancel. Null = forever. */
    maxCycles: { type: 'integer' },

    /** Cancellation policy — controls customer-side cancel
     *  behaviour from the portal. */
    cancellationPolicy: {
      type: 'enum',
      enumName: 'commerce_subscription_cancel_policy',
      enum: ['immediate', 'end_of_cycle', 'manager_required'],
      default: 'end_of_cycle',
    },

    /** Visual identity. */
    imageUrl: { type: 'url' },
    color: { type: 'string', length: 16 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
  ]
}
