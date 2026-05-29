import { BaseModel, Model } from '@buildlish/core'

/**
 * Subscription — a customer's instance of a RecurringPlan. Holds the
 * current billing cycle, dunning state, payment method, and history
 * pointers. Generates Invoices through BillingRuns.
 */
@Model({
  tableName: 'acc_subscriptions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Subscription extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // SUB-2026-00001
    customerId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    planId: { type: 'uuid', required: true, reference: { table: 'acc_recurring_plans', field: 'id', onDelete: 'RESTRICT' } },

    // ─── Pricing snapshot (frozen at signup) ───────────────────────
    currencyCode: { type: 'string', length: 3, required: true },
    pricingSnapshot: { type: 'jsonb' },                                                                // copied from plan + items at signup
    quantity: { type: 'decimal', precision: 18, scale: 4, default: '1' },                              // base qty (seats / units)

    // ─── Term ──────────────────────────────────────────────────────
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    cancelAtPeriodEnd: { type: 'boolean', default: false },
    cancellationScheduledAt: { type: 'date' },

    trialStartDate: { type: 'date' },
    trialEndDate: { type: 'date' },

    // ─── Current cycle ─────────────────────────────────────────────
    currentPeriodStart: { type: 'date' },
    currentPeriodEnd: { type: 'date' },
    nextBillingDate: { type: 'date' },
    lastBilledAt: { type: 'datetime' },
    billingAnchorDay: { type: 'integer' },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_subscription_state_enum',
      enum: ['draft', 'trial', 'active', 'past_due', 'unpaid', 'paused', 'cancelled', 'ended', 'awaiting_payment_method'],
      required: true,
      default: 'draft',
    },
    activatedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    cancellationReason: {
      type: 'enum',
      enumName: 'acc_subscription_cancel_reason_enum',
      enum: ['voluntary', 'price', 'features', 'competition', 'business_changes', 'failed_payment', 'fraud', 'agreement_ended', 'other'],
    },
    pausedAt: { type: 'datetime' },
    pauseResumeAt: { type: 'datetime' },

    // ─── Dunning ────────────────────────────────────────────────────
    failedPaymentCount: { type: 'integer', default: 0 },
    lastFailedAt: { type: 'datetime' },
    nextRetryAt: { type: 'datetime' },
    dunningLadderCode: { type: 'string', length: 60 },

    // ─── Payment ────────────────────────────────────────────────────
    defaultPaymentMethodKind: {
      type: 'enum',
      enumName: 'acc_subscription_payment_method_kind_enum',
      enum: ['card', 'sepa_dd', 'ach', 'bank_transfer', 'invoice_email', 'wallet', 'manual'],
      default: 'card',
    },
    paymentProvider: { type: 'string', length: 60 },                                                   // 'stripe', 'moyasar', 'hyperpay'
    paymentMethodToken: { type: 'string', length: 200 },                                               // provider token
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },

    // ─── Revenue recognition linkage ───────────────────────────────
    revenueContractId: { type: 'uuid', reference: { table: 'acc_revenue_contracts', field: 'id', onDelete: 'SET NULL' } },     // pairs with accounting-revenue

    // ─── Telemetry (cached) ────────────────────────────────────────
    mrr: { type: 'decimal', precision: 24, scale: 6 },                                                 // monthly recurring revenue
    arr: { type: 'decimal', precision: 24, scale: 6 },
    lifetimeInvoicedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    lifetimePaidAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    invoicesGeneratedCount: { type: 'integer', default: 0 },

    // ─── Discounts ─────────────────────────────────────────────────
    discountPct: { type: 'decimal', precision: 5, scale: 2 },
    discountAmount: { type: 'decimal', precision: 24, scale: 6 },
    discountValidUntil: { type: 'date' },
    couponCode: { type: 'string', length: 60 },

    // ─── Multi-dim ──────────────────────────────────────────────────
    salespersonId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    accountManagerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },

    customFields: { type: 'jsonb' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['customerId', 'state'] },
    { columns: ['state', 'nextBillingDate'] },
    { columns: ['planId'] },
    { columns: ['nextRetryAt'] },
    { columns: ['revenueContractId'] },
  ]
}
