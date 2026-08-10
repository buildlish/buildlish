import { BaseModel, Model } from '@buildlish/core'

/**
 * Region — a commercial geography.
 *
 * Examples: "GCC", "EU", "USA", "Worldwide". A region carries:
 *   • One currency (carts created in this region price + check
 *     out in this currency)
 *   • A tax-behaviour flag (tax-inclusive vs tax-additional)
 *   • Allowed payment + fulfillment provider codes (which Stripe
 *     account, which Aramex contract, etc.)
 *   • A list of countries it covers (CommerceRegionCountry join)
 *
 * The storefront infers a shopper's region from IP + cookies; the
 * cart is anchored to that region for its entire lifetime to
 * keep pricing + payment options stable through checkout.
 */
@Model({
  tableName: 'commerce_regions',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A commercial geography — currency + tax + provider scope.',
    module: 'commerce.region',
    nameField: 'name',
    summaryFields: ['code', 'currencyCode', 'isActive'],
  },
})
export class Region extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 60, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },

    currencyCode: {
      type: 'string', length: 8, required: true,
      reference: { table: 'commerce_currencies', field: 'code', onDelete: 'RESTRICT' },
    },

    /** Tax behaviour — does the displayed price already include tax? */
    taxInclusive: { type: 'boolean', default: true },
    /** Default tax rate applied when no CommerceTaxRate row matches. */
    defaultTaxRate: { type: 'decimal', precision: 6, scale: 4, default: 0 },

    /** Allowed providers — codes that PaymentProviderRegistry +
     *  ShippingProviderRegistry expose. Empty array means all. */
    paymentProviderCodes: { type: 'array', arrayType: 'string' },
    shippingProviderCodes: { type: 'array', arrayType: 'string' },

    /** Whether automatic taxes are computed (vs merchant hand-set). */
    automaticTaxes: { type: 'boolean', default: false },

    /** Whether gift cards purchasable in this region. */
    giftCardsEnabled: { type: 'boolean', default: true },

    /** Optional language/locale default for this region (drives
     *  storefront copy translation). */
    locale: { type: 'string', length: 12 },

    /** Used by the storefront IP-lookup → region resolver. ISO
     *  3166-1 alpha-2 codes; many-to-many via
     *  commerce_region_countries. */
    isActive: { type: 'boolean', default: true },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['currencyCode'] },
    { columns: ['isActive'] },
  ]
}
