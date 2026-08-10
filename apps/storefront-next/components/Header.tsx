'use client'

import Link from 'next/link'
import { ShoppingBag, User } from 'lucide-react'

/**
 * Header — sticky top bar with logo + nav + cart link.
 * Cart count badge updates client-side when buttons fire the
 * `cart:changed` event (a tiny pub/sub for not needing a state
 * library in the reference store).
 */
import { useEffect, useState } from 'react'

export function Header() {
  const [cartCount, setCartCount] = useState(0)

  useEffect(() => {
    const refresh = async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_BUILDLISH_API}/store/carts`, {
          credentials: 'include',
          headers: { 'X-Channel': process.env.NEXT_PUBLIC_CHANNEL || 'online_main' },
        })
        if (!res.ok) return
        const data = await res.json()
        const n = Array.isArray(data?.lines) ? data.lines.reduce((a: number, l: any) => a + Number(l.qty || 0), 0) : 0
        setCartCount(n)
      } catch { /* noop */ }
    }
    refresh()
    const handler = () => refresh()
    window.addEventListener('cart:changed', handler)
    return () => window.removeEventListener('cart:changed', handler)
  }, [])

  return (
    <header className="sticky top-0 z-50 backdrop-blur bg-[var(--background)]/90 border-b border-[color:var(--border)]">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-6">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Buildlish
        </Link>
        <nav className="hidden sm:flex gap-5 text-sm text-[color:var(--muted)]">
          <Link href="/products" className="hover:text-[var(--foreground)]">Shop</Link>
          <Link href="/account" className="hover:text-[var(--foreground)]">Account</Link>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <Link href="/account" className="h-9 w-9 rounded-md inline-flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.04]">
            <User className="h-4 w-4" />
          </Link>
          <Link href="/cart" className="relative h-9 px-3 rounded-md inline-flex items-center gap-1.5 text-sm border border-[color:var(--border)] hover:border-foreground/30">
            <ShoppingBag className="h-3.5 w-3.5" />
            Cart
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-brand text-brand-fg text-[10px] font-semibold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  )
}
