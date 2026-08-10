import { BaseModel, Model } from '@buildlish/core'

/**
 * SalesChannel — a surface that sells.
 *
 * Examples:
 *   • `online_main` — D2C webstore
 *   • `pos_riyadh`  — physical store register
 *   • `b2b_portal`  — wholesale portal with NET terms
 *   • `noon`        — Noon marketplace adapter
 *
 * Products opt INTO a channel via `commerce_channel_products`.
 * That gives merchants fine control over channel-specific
 * assortment without duplicating the catalog.
 *
 * `defaultRegionId` anchors carts created against this channel
 * unless the storefront IP resolver overrides. The cart engine
 * also reads `pricelistId` for channel-specific pricing tier.
 */
@Model({
  tableName: 'commerce_sales_channels',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A surface that sells — online store, POS, marketplace, B2B portal.',
    module: 'commerce.sales_channels',
    nameField: 'name',
    summaryFields: ['code', 'kind', 'isActive'],
  },
})
export class SalesChannel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    kind: {
      type: 'enum',
      enumName: 'commerce_sales_channel_kind',
      enum: ['online', 'pos', 'marketplace', 'b2b', 'mobile_app', 'social', 'wholesale', 'custom'],
      required: true,
    },

    /** Default region for carts created on this channel. */
    defaultRegionId: {
      type: 'uuid',
      reference: { table: 'commerce_regions', onDelete: 'SET NULL' },
    },

    /** Soft link to products.pricelists for channel pricing tier. */
    pricelistId: {
      type: 'uuid',
      reference: { table: 'pricelists', onDelete: 'SET NULL' },
    },

    /** When true, channel inherits the FULL catalog automatically.
     *  Per-product opt-out via ChannelProduct.excluded. */
    inheritAll: { type: 'boolean', default: false },

    /** Brand surface customisation for the channel (colours, logo,
     *  domain). The storefront reads this to render correctly. */
    brand: { type: 'jsonb' },

    /** Public storefront domain — for online channels. */
    domain: { type: 'string', length: 200 },

    /** Default customer group — drives group pricing on this
     *  channel (e.g. b2b channel → wholesale group). */
    defaultCustomerGroupId: { type: 'uuid' },

    /** Whether anonymous shoppers can check out without an account.
     *  B2B portals usually require auth; D2C usually doesn't. */
    requiresAuth: { type: 'boolean', default: false },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['domain'] },
    { columns: ['isActive'] },
  ]
}
