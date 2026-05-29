import { BaseModel, Model } from '@buildlish/core'

/**
 * RecurringPlanItem — a billable component of a RecurringPlan: the
 * base subscription line, an add-on, a per-seat charge, a metered API
 * call. Plans assemble billed lines from these items.
 */
@Model({
  tableName: 'acc_recurring_plan_items',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecurringPlanItem extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: { type: 'uuid', required: true, reference: { table: 'acc_recurring_plans', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    itemKind: {
      type: 'enum',
      enumName: 'acc_recurring_plan_item_kind_enum',
      enum: ['base_fee', 'per_seat', 'per_unit', 'usage', 'addon', 'one_time', 'discount_credit'],
      required: true,
      default: 'base_fee',
    },

    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },

    // ─── Pricing ────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    unitPrice: { type: 'decimal', precision: 24, scale: 6 },
    pricingTiers: { type: 'jsonb' },                                                                  // [{upTo, unitPrice, flatFee}]
    minQty: { type: 'decimal', precision: 18, scale: 4 },
    maxQty: { type: 'decimal', precision: 18, scale: 4 },
    includedQty: { type: 'decimal', precision: 18, scale: 4 },                                        // free included in base (overage starts after)

    // ─── Usage meter (for usage items) ─────────────────────────────
    usageMeterCode: { type: 'string', length: 100 },                                                  // 'api_calls','gb_storage'
    usageAggregation: {
      type: 'enum',
      enumName: 'acc_recurring_usage_aggregation_enum',
      enum: ['sum', 'max', 'last', 'unique', 'avg'],
      default: 'sum',
    },

    revenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    deferredRevenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    taxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },

    isRequired: { type: 'boolean', default: true },                                                   // optional add-on if false
    isProrated: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['planId', 'sequence'] },
    { columns: ['itemKind'] },
    { columns: ['variantId'] },
    { columns: ['usageMeterCode'] },
  ]
}
