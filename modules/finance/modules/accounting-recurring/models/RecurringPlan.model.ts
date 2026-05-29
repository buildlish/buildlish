import { BaseModel, Model } from '@buildlish/core'

/**
 * RecurringPlan — the catalog-level subscription template: "Pro
 * monthly", "Enterprise annual". One plan can hold multiple items
 * (base fee + per-seat + per-API-call) and price books per currency.
 *
 *   - `pricingModel` covers flat, tiered, volume, graduated, usage,
 *     per-seat, per-unit, and hybrid in one enum.
 *   - Trials, setup fees, billing-anchor day, proration policy all
 *     live on the plan but can be overridden at Subscription time.
 */
@Model({
  tableName: 'acc_recurring_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecurringPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    publicDescription: { type: 'text' },                                                            // for hosted pricing pages

    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'SET NULL' } },

    // ─── Cadence ────────────────────────────────────────────────────
    billingInterval: {
      type: 'enum',
      enumName: 'acc_recurring_billing_interval_enum',
      enum: ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'semiannual', 'annual', 'biennial', 'one_time', 'custom'],
      required: true,
      default: 'monthly',
    },
    intervalCount: { type: 'integer', default: 1 },                                                  // e.g. every 3 months
    billingAnchorDay: { type: 'integer' },                                                            // 1..31 — null = signup anchor
    billingMode: {
      type: 'enum',
      enumName: 'acc_recurring_billing_mode_enum',
      enum: ['in_advance', 'in_arrears', 'mixed'],
      required: true,
      default: 'in_advance',
    },

    // ─── Pricing ────────────────────────────────────────────────────
    pricingModel: {
      type: 'enum',
      enumName: 'acc_recurring_pricing_model_enum',
      enum: ['flat', 'per_unit', 'per_seat', 'tiered', 'volume', 'graduated', 'usage_metered', 'package', 'hybrid'],
      required: true,
      default: 'flat',
    },
    defaultCurrencyCode: { type: 'string', length: 3, required: true },
    priceBook: { type: 'jsonb' },                                                                     // [{currency, basePrice, tiers, perUnitPrice}]

    setupFeeAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Trials ────────────────────────────────────────────────────
    trialPeriodDays: { type: 'integer' },
    requirePaymentMethodAtTrial: { type: 'boolean', default: false },

    // ─── Proration ─────────────────────────────────────────────────
    prorationPolicy: {
      type: 'enum',
      enumName: 'acc_recurring_proration_policy_enum',
      enum: ['daily', 'monthly', 'none', 'next_cycle_only', 'custom'],
      default: 'daily',
    },

    // ─── Default invoice settings ──────────────────────────────────
    defaultPaymentTermId: { type: 'uuid', reference: { table: 'acc_payment_terms', field: 'id', onDelete: 'SET NULL' } },
    defaultJournalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },
    defaultRevenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    defaultDeferredRevenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    defaultTaxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },

    autoApplyEinvoicing: { type: 'boolean', default: false },
    autoChargePaymentMethod: { type: 'boolean', default: false },

    isActive: { type: 'boolean', default: true, required: true },
    isPublic: { type: 'boolean', default: false },                                                    // visible on hosted pricing page
    sequence: { type: 'integer', default: 100 },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive', 'sequence'] },
    { columns: ['productTemplateId'] },
  ]
}
