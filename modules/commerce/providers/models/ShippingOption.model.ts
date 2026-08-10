import { BaseModel, Model } from '@buildlish/core'

/**
 * ShippingOption — a quote returned by a shipping provider, saved
 * on the cart so the checkout flow can present it again on the
 * payment page without re-quoting.
 *
 * Caches for 15 min — same TTL as inventory reservations. If the
 * destination address changes, the cart engine invalidates these.
 */
@Model({
  tableName: 'commerce_shipping_options',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class ShippingOption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cartId: {
      type: 'uuid', required: true,
      reference: { table: 'commerce_carts', onDelete: 'CASCADE' },
    },

    providerCode: { type: 'string', length: 100, required: true },
    /** Provider-side rate id — used on createLabel. */
    rateId: { type: 'string', length: 200, required: true },

    carrierCode: { type: 'string', length: 100 },
    serviceLevel: { type: 'string', length: 100 },

    amount: { type: 'decimal', precision: 14, scale: 2, required: true },
    currency: { type: 'string', length: 8, required: true },
    estimatedDays: { type: 'integer' },

    /** When this option was selected by the shopper. */
    selectedAt: { type: 'datetime' },
    /** Quote expires after this. */
    expiresAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cartId'] },
    { columns: ['providerCode'] },
    { columns: ['expiresAt'] },
  ]
}
