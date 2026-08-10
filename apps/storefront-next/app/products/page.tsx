import { buildlish } from '@/lib/client'
import { ProductCard } from '@/components/ProductCard'

/** Catalog page — RSC, paginated client-side later via search params. */
export default async function ProductsPage() {
  const { data: products } = await buildlish.products.list({ limit: 50 })
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-semibold mb-4">All products</h1>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  )
}
