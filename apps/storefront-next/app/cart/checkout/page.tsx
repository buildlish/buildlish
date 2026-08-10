'use client'

import { useEffect, useState } from 'react'
import { buildlish, type Cart, type CartLine } from '@/lib/client'
import { money } from '@/lib/format'

interface AddressForm {
  firstName: string; lastName: string; email: string; phone: string
  addressLine1: string; addressLine2: string; city: string; postalCode: string
  countryCode: string
}

const emptyAddr: AddressForm = {
  firstName: '', lastName: '', email: '', phone: '',
  addressLine1: '', addressLine2: '', city: '', postalCode: '',
  countryCode: 'SA',
}

export default function CheckoutPage() {
  const [cart, setCart] = useState<Cart | null>(null)
  const [lines, setLines] = useState<CartLine[]>([])
  const [addr, setAddr] = useState<AddressForm>(emptyAddr)
  const [paymentMethod, setPaymentMethod] = useState('manual')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      const data = await buildlish.carts.me()
      setCart(data.cart); setLines(data.lines || [])
    })()
  }, [])

  const submit = async () => {
    if (!cart) return
    setBusy(true); setError(null)
    try {
      await buildlish.carts.setAddress('shipping', addr)
      await buildlish.carts.setAddress('billing', addr)
      const result = await buildlish.carts.complete({
        paymentProviderCode: paymentMethod,
        paidAmount: Number(cart.totalAmount),
      })
      window.dispatchEvent(new Event('cart:changed'))
      const params = new URLSearchParams()
      if (result.salesOrderId) params.set('order', result.salesOrderId)
      window.location.href = `/success?${params.toString()}`
    } catch (err: any) {
      setError(err?.message || 'Checkout failed')
    } finally { setBusy(false) }
  }

  if (!cart) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center">Loading…</div>
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 grid md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-5">
        <h1 className="text-2xl font-semibold">Checkout</h1>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[color:var(--muted)]">Contact</h2>
          <input className="w-full h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="Email" value={addr.email} onChange={(e) => setAddr({...addr, email: e.target.value})} />
          <input className="w-full h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="Phone" value={addr.phone} onChange={(e) => setAddr({...addr, phone: e.target.value})} />
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[color:var(--muted)]">Shipping address</h2>
          <div className="grid grid-cols-2 gap-2">
            <input className="h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="First name" value={addr.firstName} onChange={(e) => setAddr({...addr, firstName: e.target.value})} />
            <input className="h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="Last name" value={addr.lastName} onChange={(e) => setAddr({...addr, lastName: e.target.value})} />
          </div>
          <input className="w-full h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="Address line 1" value={addr.addressLine1} onChange={(e) => setAddr({...addr, addressLine1: e.target.value})} />
          <input className="w-full h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="Address line 2 (optional)" value={addr.addressLine2} onChange={(e) => setAddr({...addr, addressLine2: e.target.value})} />
          <div className="grid grid-cols-3 gap-2">
            <input className="h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="City" value={addr.city} onChange={(e) => setAddr({...addr, city: e.target.value})} />
            <input className="h-10 px-3 rounded-md border border-[color:var(--border)]" placeholder="Postal code" value={addr.postalCode} onChange={(e) => setAddr({...addr, postalCode: e.target.value})} />
            <select className="h-10 px-3 rounded-md border border-[color:var(--border)]" value={addr.countryCode} onChange={(e) => setAddr({...addr, countryCode: e.target.value})}>
              <option value="SA">Saudi Arabia</option>
              <option value="AE">UAE</option>
              <option value="EG">Egypt</option>
              <option value="US">United States</option>
              <option value="GB">United Kingdom</option>
            </select>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[color:var(--muted)]">Payment</h2>
          <div className="space-y-2">
            {['manual', 'stripe'].map((m) => (
              <label key={m} className={`flex items-center gap-2 p-3 rounded-md border ${paymentMethod === m ? 'border-foreground' : 'border-[color:var(--border)]'}`}>
                <input type="radio" name="payment" value={m} checked={paymentMethod === m} onChange={() => setPaymentMethod(m)} />
                <span className="text-sm font-medium capitalize">{m}</span>
                {m === 'manual' && <span className="text-xs text-[color:var(--muted)] ms-2">cash on delivery</span>}
              </label>
            ))}
          </div>
        </section>

        {error && <div className="rounded-md border border-red-500/30 bg-red-50 text-red-700 p-3 text-sm">{error}</div>}

        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="w-full h-11 rounded-lg bg-brand text-brand-fg font-medium disabled:opacity-50"
        >
          {busy ? 'Placing order…' : `Place order — ${money(Number(cart.totalAmount), cart.currencyCode)}`}
        </button>
      </div>

      <aside className="p-4 rounded-lg border border-[color:var(--border)] space-y-2 text-sm">
        <h2 className="font-semibold">Summary</h2>
        {lines.map((l) => (
          <div key={l.id} className="flex justify-between text-[color:var(--muted)]">
            <span className="truncate me-2">{l.productName} × {Number(l.qty)}</span>
            <span className="tabular-nums shrink-0">{money(Number(l.totalAmount), cart.currencyCode)}</span>
          </div>
        ))}
        <div className="border-t border-[color:var(--border)] pt-2 flex justify-between font-semibold">
          <span>Total</span><span>{money(Number(cart.totalAmount), cart.currencyCode)}</span>
        </div>
      </aside>
    </div>
  )
}
