import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentSession — one row per attempt to charge a cart.
 *
 * Created when the storefront calls `init`; mutates through
 * authorize → captured. Refunds add another row (negative
 * amount) referencing the original via `parentSessionId` so we
 * preserve a clean audit trail.
 *
 * Webhook deliveries flip status by looking up by `externalId`.
 */
@Model({
  tableName: 'commerce_payment_sessions',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A payment attempt for a cart — created at init, captured on success.',
    module: 'commerce.providers',
    nameField: 'externalId',
    summaryFields: ['providerCode', 'status', 'amount', 'currency'],
  },
})
export class PaymentSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cartId: {
      type: 'uuid',
      reference: { table: 'commerce_carts', onDelete: 'SET NULL' },
    },
    salesOrderId: { type: 'uuid' },

    providerCode: { type: 'string', length: 100, required: true },
    /** Provider-side id (Stripe pi_…). Unique per provider. */
    externalId: { type: 'string', length: 250, required: true },

    status: {
      type: 'enum',
      enumName: 'commerce_payment_session_status',
      enum: ['pending', 'authorized', 'captured', 'failed', 'refunded', 'cancelled'],
      default: 'pending',
    },

    amount: { type: 'decimal', precision: 14, scale: 2, required: true },
    currency: { type: 'string', length: 8, required: true },

    /** Client-side handles. */
    clientSecret: { type: 'string', length: 500 },
    redirectUrl: { type: 'string', length: 500 },

    /** When a refund row, the original session. */
    parentSessionId: {
      type: 'uuid',
      reference: { table: 'commerce_payment_sessions', onDelete: 'SET NULL' },
    },

    /** Last response from the provider — useful for debugging. */
    rawResponse: { type: 'jsonb' },

    /** When status moved to authorized / captured. */
    authorizedAt: { type: 'datetime' },
    capturedAt: { type: 'datetime' },
    failedAt: { type: 'datetime' },
    failureReason: { type: 'text' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cartId'] },
    { columns: ['salesOrderId'] },
    { columns: ['externalId'] },
    { columns: ['providerCode', 'externalId'], unique: true },
    { columns: ['status'] },
  ]
}
