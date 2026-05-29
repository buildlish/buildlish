import { BaseModel, Model } from '@buildlish/core'

/**
 * SubscriptionItem — instance of a RecurringPlanItem on a specific
 * Subscription. Carries quantity, optional unit-price override
 * (negotiated discount), and the running cycle's billed amount.
 */
@Model({
  tableName: 'acc_subscription_items',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SubscriptionItem extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    subscriptionId: { type: 'uuid', required: true, reference: { table: 'acc_subscriptions', field: 'id', onDelete: 'CASCADE' } },
    planItemId: { type: 'uuid', required: true, reference: { table: 'acc_recurring_plan_items', field: 'id', onDelete: 'RESTRICT' } },
    sequence: { type: 'integer', default: 1 },

    itemKind: {
      type: 'enum',
      enumName: 'acc_recurring_plan_item_kind_enum',
      enum: ['base_fee', 'per_seat', 'per_unit', 'usage', 'addon', 'one_time', 'discount_credit'],
      required: true,
      default: 'base_fee',
    },

    quantity: { type: 'decimal', precision: 18, scale: 4, default: '1' },

    currencyCode: { type: 'string', length: 3 },
    unitPriceOverride: { type: 'decimal', precision: 24, scale: 6 },                                  // null = use plan price
    discountPctOverride: { type: 'decimal', precision: 5, scale: 2 },

    // ─── Cycle aggregates ──────────────────────────────────────────
    usageThisCycle: { type: 'decimal', precision: 18, scale: 4, default: '0' },                       // for usage items
    amountThisCycle: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    lifetimeUsage: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    lifetimeAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    addedAt: { type: 'date' },
    removedAt: { type: 'date' },                                                                       // null = active
    state: {
      type: 'enum',
      enumName: 'acc_subscription_item_state_enum',
      enum: ['active', 'paused', 'removed', 'ended'],
      required: true,
      default: 'active',
    },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['subscriptionId', 'sequence'] },
    { columns: ['planItemId'] },
    { columns: ['state'] },
  ]
}
