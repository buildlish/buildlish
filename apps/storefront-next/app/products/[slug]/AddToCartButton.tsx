'use client'

import { useState } from 'react'
import { buildlish } from '@/lib/client'
import { Check, ShoppingBag, Loader2 } from 'lucide-react'

export function AddToCartButton({ productId }: { productId: string }) {
  const [qty, setQty] = useState(1)
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(false)

  const handleAdd = async () => {
    setBusy(true); setAdded(false)
    try {
      // Ensure cart exists.
      const { cart } = await buildlish.carts.me()
      if (!cart) await buildlish.carts.create()
      await buildlish.carts.addLine(productId, qty)
      setAdded(true)
      window.dispatchEvent(new Event('cart:changed'))
      setTimeout(() => setAdded(false), 1800)
    } finally { setBusy(false) }
  }

  return (
    <div className="mt-6 flex items-center gap-3">
      <div className="inline-flex items-center border border-[color:var(--border)] rounded-lg overflow-hidden">
        <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-10 px-3 hover:bg-black/[0.04] dark:hover:bg-white/[0.04]">−</button>
        <span className="px-3 tabular-nums min-w-8 text-center">{qty}</span>
        <button type="button" onClick={() => setQty((q) => q + 1)} className="h-10 px-3 hover:bg-black/[0.04] dark:hover:bg-white/[0.04]">+</button>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={handleAdd}
        className="h-10 px-5 rounded-lg bg-brand text-brand-fg font-medium inline-flex items-center gap-2 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" />
          : added ? <Check className="h-4 w-4" />
          : <ShoppingBag className="h-4 w-4" />}
        {busy ? 'Adding…' : added ? 'Added' : 'Add to cart'}
      </button>
    </div>
  )
}
