import { BaseModel, Model } from '@buildlish/core'

/**
 * Cart — a shopper's in-progress order.
 *
 * Lifecycle: `active` → `checkout` → `converted` | `abandoned` | `expired`.
 *
 *   active     — items being added, no checkout started
 *   checkout   — payment session initialised, inventory reserved
 *   converted  — payment captured, sales_order row created, cart frozen
 *   abandoned  — engine flagged after 24h+ idle on `checkout`
 *   expired    — TTL hit (90d), GC'd
 *
 * Anchored to (channelId, regionId) for stable pricing through
 * the lifetime. Customer is optional — guest checkout is the norm
 * for D2C. `sessionToken` is the cookie-side handle for anonymous
 * shoppers; the engine resolves either by id or by token.
 *
 * Totals are denormalised: every line write recomputes
 * subtotal/discount/shipping/tax/total. Same snapshot pattern POS
 * uses — makes the storefront's cart page render zero-cost.
 */
@Model({
  tableName: 'commerce_carts',
  acl: false,           // public storefront writes
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A shopper\'s in-progress order — anchored to a channel + region.',
    module: 'commerce.cart',
    nameField: 'sessionToken',
    summaryFields: ['state', 'channelCode', 'regionCode', 'totalAmount'],
  },
  workflow: {
    field: 'state',
    states: {
      active:    { label: 'Active',    sequence: 10, color: '#10B981' },
      checkout:  { label: 'Checkout',  sequence: 20, color: '#F59E0B' },
      converted: { label: 'Converted', sequence: 30, color: '#7C3AED' },
      abandoned: { label: 'Abandoned', sequence: 40, color: '#EF4444' },
      expired:   { label: 'Expired',   sequence: 50, color: '#64748B' },
    },
    transitions: [
      { from: 'active',   to: 'checkout' },
      { from: 'checkout', to: 'active' },       // back to edit
      { from: 'checkout', to: 'converted' },
      { from: 'active',   to: 'abandoned' },
      { from: 'checkout', to: 'abandoned' },
      { from: 'active',   to: 'expired' },
      { from: 'abandoned', to: 'active' },      // recovery
    ],
  },
})
export class Cart extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Cookie-side handle for anonymous shoppers. Storefront
     *  generates on first add-to-cart. */
    sessionToken: { type: 'string', length: 80, unique: true },

    /** Pinned for the lifetime of the cart. */
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_sales_channels', onDelete: 'RESTRICT' },
    },
    channelCode: { type: 'string', length: 100 },  // denormalised for log searches

    regionId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_regions', onDelete: 'RESTRICT' },
    },
    regionCode: { type: 'string', length: 60 },
    currencyCode: { type: 'string', length: 8 },

    state: {
      type: 'enum',
      enumName: 'commerce_cart_state',
      enum: ['active', 'checkout', 'converted', 'abandoned', 'expired'],
      default: 'active',
    },

    /** Optional customer link — null for guest. */
    customerId: { type: 'uuid' },
    /** Snapshot of the email for guest checkout — required at
     *  payment time. */
    email: { type: 'string', length: 250 },

    /** Soft customer-group link for B2B group pricing. */
    customerGroupId: { type: 'uuid' },

    /** Rolled totals (engine writes on every line mutation). */
    subtotalAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    discountAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    shippingAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    taxAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    giftCardAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    totalAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },

    /** Promotions applied — array of { code, type, value, lineAffectedIds }. */
    promotions: { type: 'jsonb' },

    /** Shipping method id (when shipping required). */
    shippingMethodCode: { type: 'string', length: 100 },
    /** Selected payment provider — pre-payment, this is just the
     *  intent. The real PaymentSession lands separately. */
    paymentProviderCode: { type: 'string', length: 100 },

    /** Captured by the storefront for cart-abandonment recovery. */
    userAgent: { type: 'string', length: 300 },
    ipAddress: { type: 'string', length: 45 },
    referrerUrl: { type: 'string', length: 500 },

    /** Last activity — drives the 24h abandonment timer + the 90d
     *  expiry. The expiry cleanup uses this index. */
    lastActivityAt: { type: 'datetime' },

    /** When the cart converted. Frozen after this. */
    convertedAt: { type: 'datetime' },
    /** Resulting sales order id. */
    salesOrderId: { type: 'uuid' },

    /** Abandonment recovery — last time a recovery message went out
     *  + how many. */
    recoveryAttempts: { type: 'integer', default: 0 },
    lastRecoveryAt: { type: 'datetime' },

    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['sessionToken'], unique: true },
    { columns: ['state'] },
    { columns: ['channelId'] },
    { columns: ['regionId'] },
    { columns: ['customerId'] },
    { columns: ['email'] },
    { columns: ['lastActivityAt'] },
    { columns: ['convertedAt'] },
  ]
}
