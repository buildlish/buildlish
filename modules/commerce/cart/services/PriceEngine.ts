import { ModelRegistry } from '@buildlish/core'

/**
 * PriceEngine — resolves the unit price for a (product, channel,
 * region, customer-group, qty) tuple.
 *
 * Precedence (most specific wins):
 *   1. ChannelProduct.priceOverride                 — channel-pinned override
 *   2. Pricelist item matching (channel.pricelistId) — group / qty tiers
 *   3. Product.price                                 — catalog default
 *
 * Returns:
 *   { unitPrice, taxRate, compareAtPrice, source }
 *
 * Tax rate from Region.defaultTaxRate unless a CommerceTaxRate
 * row matches more specifically. PriceEngine doesn't try to be
 * authoritative about tax — that's TaxEngine's job; we surface
 * the region rate here as a sensible default.
 *
 * Inputs are optional everywhere: missing channel = catalog
 * default + region tax. Missing region = catalog default + 0
 * tax. Lets storefront PDPs render cheaply without needing the
 * shopper's full session.
 */
export interface PriceContext {
  productId: string
  channelId?: string | null
  regionId?: string | null
  customerGroupId?: string | null
  qty?: number
}

export interface PriceResolution {
  unitPrice: number
  compareAtPrice?: number
  taxRate: number
  source: 'channel_override' | 'pricelist' | 'catalog' | 'unknown'
}

export class PriceEngine {
  static async resolve(ctx: PriceContext): Promise<PriceResolution> {
    const product = await this.resolveProduct(ctx.productId)
    const catalogPrice = Number(product?.price ?? product?.salePrice ?? 0)
    const compareAtCatalog = product?.compareAtPrice ?? product?.listPrice ?? undefined

    // 1. Channel override.
    if (ctx.channelId) {
      const ChannelProduct: any = ModelRegistry.get('commerce_channel_products')
      if (ChannelProduct) {
        const rows: any[] = await ChannelProduct.findAll({
          where: { channelId: ctx.channelId, productId: ctx.productId }, limit: 1,
        }).catch(() => [])
        const cp = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
        if (cp && cp.priceOverride != null) {
          return {
            unitPrice: Number(cp.priceOverride),
            compareAtPrice: cp.compareAtPrice != null ? Number(cp.compareAtPrice) : (compareAtCatalog ? Number(compareAtCatalog) : undefined),
            taxRate: await this.resolveTaxRate(ctx),
            source: 'channel_override',
          }
        }
      }

      // 2. Pricelist resolution. Soft — only when the products
      //    module's pricelist tables are loaded.
      const Channel: any = ModelRegistry.get('commerce_sales_channels')
      const chan = Channel ? (await Channel.findById(ctx.channelId).catch(() => null)) : null
      if (chan?.pricelistId) {
        const tier = await this.resolvePricelistTier(chan.pricelistId, ctx.productId, ctx.qty ?? 1)
        if (tier != null) {
          return {
            unitPrice: tier,
            compareAtPrice: compareAtCatalog ? Number(compareAtCatalog) : undefined,
            taxRate: await this.resolveTaxRate(ctx),
            source: 'pricelist',
          }
        }
      }
    }

    // 3. Catalog default.
    return {
      unitPrice: catalogPrice,
      compareAtPrice: compareAtCatalog ? Number(compareAtCatalog) : undefined,
      taxRate: await this.resolveTaxRate(ctx),
      source: catalogPrice > 0 ? 'catalog' : 'unknown',
    }
  }

  // ── internals ─────────────────────────────────────────────────

  private static async resolveProduct(productId: string): Promise<any | null> {
    const Product: any = ModelRegistry.get('products')
    if (!Product) return null
    return await Product.findById(productId).catch(() => null)
  }

  /**
   * Best-effort pricelist tier. Uses pricelist_items if the table
   * is registered. Returns null on miss so caller falls back.
   */
  private static async resolvePricelistTier(pricelistId: string, productId: string, qty: number): Promise<number | null> {
    const PricelistItem: any = ModelRegistry.get('pricelist_items')
    if (!PricelistItem) return null
    const rows: any[] = await PricelistItem.findAll({
      where: { pricelistId, productId }, limit: 50,
    }).catch(() => [])
    if (!Array.isArray(rows) || rows.length === 0) return null
    // Pick the highest minQty that the cart qty satisfies.
    const eligible = rows
      .filter((r) => Number(r.minQty ?? 1) <= qty)
      .sort((a, b) => Number(b.minQty ?? 1) - Number(a.minQty ?? 1))
    if (eligible.length === 0) return null
    return Number(eligible[0].price ?? 0)
  }

  /**
   * Resolve tax rate. Reads Region.defaultTaxRate; richer TaxRate
   * row matching can be added later.
   */
  private static async resolveTaxRate(ctx: PriceContext): Promise<number> {
    if (!ctx.regionId) return 0
    const Region: any = ModelRegistry.get('commerce_regions')
    if (!Region) return 0
    const region = await Region.findById(ctx.regionId).catch(() => null)
    if (!region) return 0
    // Quick check for a more specific tax rate row.
    const TaxRate: any = ModelRegistry.get('commerce_tax_rates')
    if (TaxRate) {
      const rows: any[] = await TaxRate.findAll({
        where: { regionId: ctx.regionId, isActive: true }, limit: 50,
      }).catch(() => [])
      // For now apply the first match — full specificity ranking
      // can come with TaxEngine.
      const generic = rows.find((r) => !r.productCategoryId && !r.customerGroupId)
      if (generic) return Number(generic.rate)
    }
    return Number(region.defaultTaxRate ?? 0)
  }
}
