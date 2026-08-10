import { buildlish } from '@/lib/client'
import { ProductCard } from '@/components/ProductCard'
import Link from 'next/link'

/**
 * Home — RSC. Loads featured products server-side for SEO + speed.
 */
export default async function HomePage() {
  const { data: products } = await buildlish.products.list({ limit: 12 })

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <section className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight">Welcome</h1>
        <p className="mt-2 text-[color:var(--muted)] max-w-xl">
          Reference storefront. Talks to your Buildlish gateway — same data the admin sees.
        </p>
        <Link
          href="/products"
          className="mt-4 inline-flex items-center px-4 h-10 rounded-lg bg-brand text-brand-fg font-medium hover:opacity-90"
        >
          Shop all
        </Link>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Featured</h2>
        {products.length === 0 ? (
          <div className="text-sm text-[color:var(--muted)]">
            No products published yet. Add some in the Buildlish admin under Products.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {products.slice(0, 8).map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </div>
  )
}
