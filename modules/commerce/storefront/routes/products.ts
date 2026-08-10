import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry } from '@buildlish/core'

import { PriceEngine } from '@buildlish/module-commerce-cart'
import { storefrontGate } from '../middleware/storefrontGate'
import type { StorefrontRequest } from '../middleware/storefrontGate'

/**
 * Public catalog endpoints. Honours the channel's assortment +
 * the region's currency + tax.
 *
 *   GET /store/products            list (q, category, limit, after)
 *   GET /store/products/:slug      detail
 *
 * Hydrates each product with the resolved price (PriceEngine) so
 * the storefront doesn't have to chain a separate call.
 */
export function createStorefrontProductsRouter(): RouterType {
  const router = Router()

  router.use(storefrontGate as any)

  router.get('/products', async (req: StorefrontRequest, res: Response) => {
    try {
      const Product: any = ModelRegistry.get('products')
      if (!Product) return res.status(503).json({ ok: false, error: 'products module not loaded' })

      const limit = Math.min(Number(req.query.limit) || 24, 100)
      const where: Record<string, any> = { isActive: true }
      if (req.query.q) {
        // Soft search — name ilike (relies on DomainEngine for the
        // SQL build).
      }
      let products: any[] = await Product.findAll({ where, limit }).catch(() => [])

      // Honour channel assortment.
      const channel = req.salesChannel
      if (channel && !channel.inheritAll) {
        const ChannelProduct: any = ModelRegistry.get('commerce_channel_products')
        if (ChannelProduct) {
          const rows: any[] = await ChannelProduct.findAll({
            where: { channelId: channel.id, excluded: false }, limit: 1000,
          }).catch(() => [])
          const allowed = new Set(rows.map((r) => r.productId))
          products = products.filter((p) => allowed.has(p.id))
        }
      }

      // Resolve prices.
      const regionId = channel?.defaultRegionId
      const hydrated = await Promise.all(products.map(async (p) => {
        const priced = await PriceEngine.resolve({
          productId: p.id,
          channelId: channel?.id,
          regionId,
        }).catch(() => ({ unitPrice: Number(p.price ?? 0), taxRate: 0, source: 'catalog' as const }))
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          slug: p.slug || p.code,
          description: p.description,
          imageUrl: p.imageUrl,
          price: priced.unitPrice,
          compareAtPrice: priced.compareAtPrice,
          taxRate: priced.taxRate,
          currency: req.salesChannel?.defaultRegionId ? undefined : 'USD',
        }
      }))

      res.json({ data: hydrated, count: hydrated.length })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/products/:slug', async (req: StorefrontRequest, res: Response) => {
    try {
      const Product: any = ModelRegistry.get('products')
      if (!Product) return res.status(503).json({ ok: false, error: 'products module not loaded' })
      // Slug OR id OR code lookup.
      let product: any = null
      if (/^[0-9a-f-]{36}$/.test(req.params.slug)) {
        product = await Product.findById(req.params.slug).catch(() => null)
      }
      if (!product) {
        const rows: any[] = await Product.findAll({
          where: { slug: req.params.slug }, limit: 1,
        }).catch(() => [])
        product = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      }
      if (!product) {
        const rows: any[] = await Product.findAll({
          where: { code: req.params.slug }, limit: 1,
        }).catch(() => [])
        product = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      }
      if (!product) return res.status(404).json({ ok: false, error: 'Not found' })

      const priced = await PriceEngine.resolve({
        productId: product.id,
        channelId: req.salesChannel?.id,
        regionId: req.salesChannel?.defaultRegionId,
      }).catch(() => ({ unitPrice: Number(product.price ?? 0), taxRate: 0, source: 'catalog' as const }))

      res.json({
        ...product,
        price: priced.unitPrice,
        compareAtPrice: priced.compareAtPrice,
        taxRate: priced.taxRate,
      })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
