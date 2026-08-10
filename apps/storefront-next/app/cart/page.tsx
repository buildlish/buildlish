'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { buildlish, type Cart, type CartLine } from '@/lib/client'
import { money } from '@/lib/format'
import { Trash2, ArrowRight } from 'lucide-react'

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null)
  const [lines, setLines] = useState<CartLine[]>([])
  const [promoCode, setPromoCode] = useState('')
  const [promoError, setPromoError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    const data = await buildlish.carts.me()
    setCart(data.cart); setLines(data.lines || [])
  }
  useEffect(() => { void refresh() }, [])

  const updateQty = async (lineId: string, qty: number) => {
    await buildlish.carts.updateLineQty(lineId, qty)
    window.dispatchEvent(new Event('cart:changed'))
    await refresh()
  }
  const remove = async (lineId: string) => {
    await buildlish.carts.removeLine(lineId)
    window.dispatchEvent(new Event('cart:changed'))
    await refresh()
  }
  const applyPromo = async () => {
    setPromoError(null)
    if (!promoCode.trim()) return
    const res = await buildlish.carts.applyPromotion(promoCode.trim().toUpperCase())
    if (!res.ok) setPromoError(res.error || 'Invalid code')
    else setPromoCode('')
    await refresh()
  }
  const checkout = async () => {
    setBusy(true)
    try {
      await buildlish.carts.checkout()
      window.location.href = '/cart/checkout'
    } finally { setBusy(false) }
  }

  if (!cart || lines.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Your cart is empty</h1>
        <Link href="/products" className="mt-4 inline-flex items-center px-4 h-10 rounded-lg bg-brand text-brand-fg font-medium">Browse products</Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-3">
        <h1 className="text-2xl font-semibold mb-2">Your cart</h1>
        {lines.map((l) => (
          <div key={l.id} className="flex items-center gap-3 p-3 rounded-lg border border-[color:var(--border)]">
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{l.productName}</div>
              <div className="text-sm text-[color:var(--muted)]">{money(l.unitPrice, cart.currencyCode)}</div>
            </div>
            <div className="inline-flex items-center border border-[color:var(--border)] rounded-md">
              <button type="button" onClick={() => updateQty(l.id, Number(l.qty) - 1)} className="h-8 w-8">−</button>
              <span className="px-2 tabular-nums min-w-8 text-center">{Number(l.qty)}</span>
              <button type="button" onClick={() => updateQty(l.id, Number(l.qty) + 1)} className="h-8 w-8">+</button>
            </div>
            <div className="w-20 text-right tabular-nums">{money(l.totalAmount, cart.currencyCode)}</div>
            <button type="button" onClick={() => remove(l.id)} className="h-8 w-8 inline-flex items-center justify-center text-[color:var(--muted)] hover:text-red-600">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <aside className="space-y-4">
        <div className="p-4 rounded-lg border border-[color:var(--border)] space-y-2 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{money(Number(cart.subtotalAmount), cart.currencyCode)}</span></div>
          {Number(cart.discountAmount) > 0 && (
            <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−{money(Number(cart.discountAmount), cart.currencyCode)}</span></div>
          )}
          {Number(cart.taxAmount) > 0 && (
            <div className="flex justify-between"><span>Tax</span><span>{money(Number(cart.taxAmount), cart.currencyCode)}</span></div>
          )}
          <div className="flex justify-between font-semibold border-t border-[color:var(--border)] pt-2">
            <span>Total</span><span>{money(Number(cart.totalAmount), cart.currencyCode)}</span>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs uppercase tracking-wider font-semibold text-[color:var(--muted)]">Promo code</label>
          <div className="flex gap-2">
            <input
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              placeholder="WELCOME10"
              className="flex-1 h-10 px-3 rounded-md border border-[color:var(--border)] text-sm uppercase font-mono"
            />
            <button onClick={applyPromo} className="h-10 px-3 rounded-md border border-[color:var(--border)] text-sm">Apply</button>
          </div>
          {promoError && <div className="text-xs text-red-600">{promoError}</div>}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={checkout}
          className="w-full h-11 rounded-lg bg-brand text-brand-fg font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {busy ? 'Loading…' : <>Checkout <ArrowRight className="h-4 w-4" /></>}
        </button>
      </aside>
    </div>
  )
}
