import Link from 'next/link'
import type { Product } from '@/lib/client'
import { money } from '@/lib/format'

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      href={`/products/${product.slug || product.code}`}
      className="block rounded-xl overflow-hidden border border-[color:var(--border)] hover:border-foreground/30 transition-colors"
    >
      <div className="aspect-square bg-black/[0.04] dark:bg-white/[0.04] flex items-center justify-center text-[color:var(--muted)] text-sm">
        {product.imageUrl
          ? <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
          : product.name.slice(0, 1)}
      </div>
      <div className="p-3">
        <div className="text-sm font-semibold leading-snug line-clamp-2">{product.name}</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-base font-semibold">{money(product.price, product.currency || 'USD')}</span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs line-through text-[color:var(--muted)]">{money(product.compareAtPrice, product.currency || 'USD')}</span>
          )}
        </div>
      </div>
    </Link>
  )
}
