import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentSession — one customer-facing payment attempt (or a one-shot
 * disbursement). Tracks the full lifecycle from "intent created" through
 * "authorized → captured → settled → refunded → disputed".
 *
 * Unifies what providers call "PaymentIntent" (Stripe), "Charge"
 * (Moyasar), "Payment" (Tap) — same shape, polymorphic adapter.
 */
@Model({
  tableName: 'acc_payment_sessions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // PAY-2026-00001
    direction: {
      type: 'enum',
      enumName: 'acc_payment_session_direction_enum',
      enum: ['inbound', 'outbound'],
      required: true,
      default: 'inbound',
    },
    sessionKind: {
      type: 'enum',
      enumName: 'acc_payment_session_kind_enum',
      enum: ['one_off', 'subscription_charge', 'invoice_pay', 'pre_auth_hold', 'mandate_setup', 'payout', 'refund', 'topup'],
      required: true,
      default: 'invoice_pay',
    },

    processorAccountId: { type: 'uuid', required: true, reference: { table: 'acc_processor_accounts', field: 'id', onDelete: 'RESTRICT' } },
    providerCode: { type: 'string', length: 60 },                                // denorm

    // ─── Amount ────────────────────────────────────────────────────
    currencyCode: { type: 'string', required: true, length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    feeAmount: { type: 'decimal', precision: 24, scale: 6 },
    netSettlementAmount: { type: 'decimal', precision: 24, scale: 6 },
    settlementCurrencyCode: { type: 'string', length: 3 },
    settlementFxRate: { type: 'decimal', precision: 18, scale: 8 },

    // ─── Method ────────────────────────────────────────────────────
    method: {
      type: 'enum',
      enumName: 'acc_payment_session_method_enum',
      enum: ['card', 'mada', 'apple_pay', 'google_pay', 'samsung_pay', 'stc_pay', 'wallet', 'bank_transfer', 'ach', 'sepa', 'swift', 'sadad', 'cash', 'check', 'crypto', 'bnpl', 'gift_card', 'store_credit'],
      required: true,
      default: 'card',
    },
    paymentMethodToken: { type: 'string', length: 200 },                          // tokenised PAN / saved method id
    cardBrand: { type: 'string', length: 30 },
    cardLast4: { type: 'string', length: 4 },
    cardExpMonth: { type: 'integer' },
    cardExpYear: { type: 'integer' },
    cardCountry: { type: 'string', length: 2 },
    walletKind: { type: 'string', length: 60 },

    // ─── Provider identifiers ──────────────────────────────────────
    providerIntentId: { type: 'string', length: 200 },                            // pi_… / ch_… / payment_…
    providerCustomerId: { type: 'string', length: 200 },
    providerPaymentMethodId: { type: 'string', length: 200 },
    providerInvoiceId: { type: 'string', length: 200 },
    providerSubscriptionId: { type: 'string', length: 200 },
    providerSourceTransactionId: { type: 'string', length: 200 },

    // ─── Counterparty ──────────────────────────────────────────────
    counterpartyKind: {
      type: 'enum',
      enumName: 'acc_payment_session_counterparty_kind_enum',
      enum: ['customer', 'vendor', 'employee', 'investor', 'self', 'unknown'],
      default: 'customer',
    },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerEmail: { type: 'string', length: 300 },
    customerName: { type: 'string', length: 200 },
    customerPhone: { type: 'string', length: 50 },
    customerIp: { type: 'string', length: 60 },
    billingAddress: { type: 'jsonb' },
    shippingAddress: { type: 'jsonb' },

    // ─── Linkage ───────────────────────────────────────────────────
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    subscriptionId: { type: 'uuid' },                                            // links accounting-recurring
    paymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'SET NULL' } },
    payoutId: { type: 'uuid', reference: { table: 'acc_payouts', field: 'id', onDelete: 'SET NULL' } },
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_payment_session_state_enum',
      enum: ['draft', 'pending', 'awaiting_3ds', 'awaiting_action', 'awaiting_capture', 'authorized', 'captured', 'partially_captured', 'partially_refunded', 'fully_refunded', 'settled', 'failed', 'cancelled', 'expired', 'disputed', 'chargeback_lost', 'chargeback_won'],
      required: true,
      default: 'draft',
    },
    initiatedAt: { type: 'datetime' },
    authorizedAt: { type: 'datetime' },
    capturedAt: { type: 'datetime' },
    settledAt: { type: 'datetime' },
    failedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },

    // ─── Failure / risk ────────────────────────────────────────────
    failureCode: { type: 'string', length: 100 },
    failureMessage: { type: 'string', length: 1000 },
    riskScore: { type: 'decimal', precision: 5, scale: 2 },
    threeDsStatus: {
      type: 'enum',
      enumName: 'acc_payment_session_3ds_status_enum',
      enum: ['not_required', 'requested', 'authenticated', 'attempted', 'failed', 'unavailable'],
      default: 'not_required',
    },

    // ─── Checkout / hosted flow ────────────────────────────────────
    hostedCheckoutUrl: { type: 'string', length: 500 },
    successReturnUrl: { type: 'string', length: 500 },
    cancelReturnUrl: { type: 'string', length: 500 },
    descriptor: { type: 'string', length: 100 },                                  // soft statement descriptor

    // ─── GL posting linkage ────────────────────────────────────────
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    feeJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    idempotencyKey: { type: 'string', length: 200 },                              // provider-side idempotency
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['providerIntentId'] },
    { columns: ['processorAccountId', 'state'] },
    { columns: ['state', 'initiatedAt'] },
    { columns: ['partnerId'] },
    { columns: ['invoiceId'] },
    { columns: ['idempotencyKey'] },
  ]
}
