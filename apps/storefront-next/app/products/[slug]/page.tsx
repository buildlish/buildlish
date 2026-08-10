import { buildlish } from '@/lib/client'
import { money } from '@/lib/format'
import { AddToCartButton } from './AddToCartButton'
import { notFound } from 'next/navigation'

/** PDP — RSC for SEO + interactive add-to-cart island. */
export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  let product
  try {
    product = await buildlish.products.get(slug)
  } catch {
    notFound()
  }
  if (!product) notFound()

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="grid md:grid-cols-2 gap-8">
        <div className="aspect-square rounded-xl bg-black/[0.04] dark:bg-white/[0.04] flex items-center justify-center text-[color:var(--muted)] text-sm overflow-hidden">
          {product.imageUrl
            ? <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
            : <span className="text-4xl">{product.name.slice(0, 1)}</span>}
        </div>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-2xl font-semibold">{money(product.price, product.currency || 'USD')}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="line-through text-[color:var(--muted)]">{money(product.compareAtPrice, product.currency || 'USD')}</span>
            )}
          </div>
          {product.description && (
            <p className="mt-4 text-[color:var(--muted)] leading-relaxed whitespace-pre-wrap">{product.description}</p>
          )}
          <AddToCartButton productId={product.id} />
        </div>
      </div>
    </div>
  )
}
