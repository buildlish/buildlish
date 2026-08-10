/**
 * BuildlishClient — minimal storefront SDK targeting /store/*.
 *
 * Server-side use: pass cookies through to anchor the cart.
 * Client-side use: relies on credentials: 'include' to forward
 * the cart_token cookie.
 *
 * Keep this dependency-free — single source of truth for every
 * API call so customisation only happens here.
 */
const API = process.env.NEXT_PUBLIC_BUILDLISH_API || 'http://localhost:3000'
const CHANNEL = process.env.NEXT_PUBLIC_CHANNEL || 'online_main'

type Json = Record<string, unknown>

async function call<T = unknown>(path: string, init: RequestInit & { cookie?: string } = {}): Promise<T> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    'X-Channel': CHANNEL,
    ...(init.headers as Json | undefined),
  }
  if (init.cookie) (headers as Record<string, string>).cookie = init.cookie
  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers,
    cache: 'no-store',
  })
  if (!res.ok && res.status !== 401) {
    const text = await res.text().catch(() => '')
    throw new Error(`Buildlish API ${path} → ${res.status}: ${text.slice(0, 200)}`)
  }
  return (await res.json()) as T
}

export interface Product {
  id: string
  slug?: string
  code: string
  name: string
  description?: string
  imageUrl?: string
  price: number
  compareAtPrice?: number
  taxRate?: number
  currency?: string
}

export interface CartLine {
  id: string
  productId: string
  productName: string
  qty: number
  unitPrice: number
  totalAmount: number
}

export interface Cart {
  id: string
  sessionToken: string
  state: string
  subtotalAmount: number
  taxAmount: number
  discountAmount: number
  shippingAmount: number
  totalAmount: number
  currencyCode: string
  promotions?: Array<{ code: string; discountAmount?: number; label?: string }>
}

export const buildlish = {
  products: {
    list: (opts: { limit?: number } = {}, cookie?: string): Promise<{ data: Product[]; count: number }> =>
      call(`/store/products?limit=${opts.limit ?? 24}`, { cookie }),
    get: (slug: string, cookie?: string): Promise<Product> =>
      call(`/store/products/${encodeURIComponent(slug)}`, { cookie }),
  },

  carts: {
    me: (cookie?: string): Promise<{ cart: Cart | null; lines?: CartLine[] }> =>
      call('/store/carts', { cookie }),
    create: (regionCode?: string): Promise<{ cart: Cart }> =>
      call('/store/carts', { method: 'POST', body: JSON.stringify({ regionCode }) }),
    addLine: (productId: string, qty = 1): Promise<{ line: CartLine }> =>
      call('/store/carts/lines', { method: 'POST', body: JSON.stringify({ productId, qty }) }),
    updateLineQty: (lineId: string, qty: number): Promise<unknown> =>
      call(`/store/carts/lines/${lineId}`, { method: 'PATCH', body: JSON.stringify({ qty }) }),
    removeLine: (lineId: string): Promise<unknown> =>
      call(`/store/carts/lines/${lineId}`, { method: 'DELETE' }),
    setAddress: (kind: 'shipping' | 'billing', address: Json): Promise<unknown> =>
      call('/store/carts/address', { method: 'POST', body: JSON.stringify({ kind, address }) }),
    applyPromotion: (code: string): Promise<{ ok: boolean; error?: string; discountAmount?: number }> =>
      call('/store/carts/promotions', { method: 'POST', body: JSON.stringify({ code }) }),
    checkout: (): Promise<{ cart: Cart }> =>
      call('/store/carts/checkout', { method: 'POST' }),
    complete: (body: { paymentProviderCode?: string; paidAmount?: number } = {}): Promise<{ cart: Cart; salesOrderId: string | null }> =>
      call('/store/carts/complete', { method: 'POST', body: JSON.stringify(body) }),
  },

  account: {
    me: (cookie?: string): Promise<Record<string, unknown> | null> =>
      call('/store/account/me', { cookie }).catch(() => null),
    orders: (cookie?: string): Promise<{ data: Array<Record<string, unknown>> }> =>
      call('/store/account/orders', { cookie }).catch(() => ({ data: [] })),
    returns: (cookie?: string): Promise<{ data: Array<Record<string, unknown>> }> =>
      call('/store/account/returns', { cookie }).catch(() => ({ data: [] })),
    giftCardBalance: (code: string): Promise<{ remainingAmount: number; currency: string; status: string } | null> =>
      call(`/store/account/gift-cards/${encodeURIComponent(code)}`).catch(() => null),
  },
}
