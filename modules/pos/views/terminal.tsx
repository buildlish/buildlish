'use client'

import React from 'react'
import {
  Store, ShoppingCart, Trash2, Plus, Minus, AlertTriangle, X, Banknote,
  CreditCard, Smartphone, Gift, ClipboardList, ReceiptText, Lock, LogOut,
} from 'lucide-react'

/**
 * POSTerminalView — the iconic touch-screen POS surface.
 *
 *   ┌─────────────────────────────────────────────────────────────────┐
 *   │  Cat rail │       Product grid           │   Order cart         │
 *   │  ▾ Drinks │  ┌────┐ ┌────┐ ┌────┐         │  Latte    ×1   8.00  │
 *   │   Coffee  │  │tile│ │tile│ │tile│         │  Croiss.  ×2  18.00  │
 *   │   Bakery  │  └────┘ └────┘ └────┘         │  ──────────────────  │
 *   │   …       │  ...                         │  Subtotal      26.00 │
 *   │           │                               │  Tax            3.90 │
 *   │           │                               │  Total         29.90 │
 *   │           │                               │  [Pay]  [Void]       │
 *   └─────────────────────────────────────────────────────────────────┘
 *
 * Open-session flow:
 *   1. If no session OPEN on this config → opening modal asks for cash drawer count
 *   2. Tap a product → adds a line; the cart re-renders with the new total
 *   3. Tap [Pay] → payment grid; pick method, enter amount, confirm
 *   4. Receipt prints; cart clears for the next order
 *
 * Pure-React MVP. No barcode scanner integration yet; the
 * cashier picks from the grid. Bigger scenarios (table service,
 * kitchen tickets, modifiers) plug in via the same APIs.
 */
interface ConfigRow { id: string; code: string; name: string; sessionState: string; currency: string }
interface SessionRow { id: string; configId: string; state: string; openingCash: number }
interface CategoryRow {
  id: string; code: string; name: string; color?: string;
  products: ProductRow[]
}
interface ProductRow { id: string; code: string; name: string; price: number; imageUrl?: string }
interface PaymentMethodRow {
  id: string; code: string; name: string; kind: string;
  allowsChange: boolean; icon?: string; color?: string;
}
interface OrderRow {
  id: string; orderNumber?: string; state: string;
  subtotalAmount: number; taxAmount: number; totalAmount: number;
  paidAmount: number; changeAmount: number;
}
interface OrderLineRow {
  id: string; productId: string; productName: string;
  qty: number; unitPrice: number; totalAmount: number;
}

export const POSTerminalView: React.FC = () => {
  const [configs, setConfigs] = React.useState<ConfigRow[]>([])
  const [configCode, setConfigCode] = React.useState<string>('')
  const [config, setConfig] = React.useState<ConfigRow | null>(null)
  const [session, setSession] = React.useState<SessionRow | null>(null)
  const [openCashInput, setOpenCashInput] = React.useState('0')
  const [catalog, setCatalog] = React.useState<CategoryRow[]>([])
  const [activeCatId, setActiveCatId] = React.useState<string | null>(null)
  const [order, setOrder] = React.useState<OrderRow | null>(null)
  const [lines, setLines] = React.useState<OrderLineRow[]>([])
  const [methods, setMethods] = React.useState<PaymentMethodRow[]>([])
  const [payModalOpen, setPayModalOpen] = React.useState(false)

  // ── Load configs on mount ──────────────────────────────────
  React.useEffect(() => {
    void fetch('/api/pos/configs', { headers: authHeaders() })
      .then((r) => r.json())
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : []
        setConfigs(list)
        if (list.length === 1) setConfigCode(list[0].code)
      })
    void fetch('/api/pos/payment-methods', { headers: authHeaders() })
      .then((r) => r.json())
      .then((rows) => setMethods(Array.isArray(rows) ? rows : []))
  }, [])

  // ── Load chosen config + catalog ───────────────────────────
  React.useEffect(() => {
    if (!configCode) return
    let cancelled = false
    void fetch(`/api/pos/catalog/${encodeURIComponent(configCode)}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return
        setConfig(json.config ?? null)
        setCatalog(Array.isArray(json.categories) ? json.categories : [])
        if (Array.isArray(json.categories) && json.categories.length > 0) {
          setActiveCatId(json.categories[0].id)
        }
        // Pull the open session if any.
        if (json.config?.activeSessionId) {
          void fetch(`/api/v1/pos_sessions/${json.config.activeSessionId}`, { headers: authHeaders() })
            .then((r) => r.json())
            .then((row) => setSession(row?.data ?? row))
        } else { setSession(null) }
      })
    return () => { cancelled = true }
  }, [configCode])

  const openSession = async () => {
    if (!configCode) return
    const res = await fetch('/api/pos/sessions/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ configCode, openingCash: Number(openCashInput) || 0 }),
    })
    const json = await res.json()
    if (json.ok && json.session) {
      setSession(json.session)
      await refreshConfig()
    }
  }

  const closeSession = async () => {
    if (!session) return
    const counted = prompt('Counted closing cash:', '0')
    if (counted == null) return
    const res = await fetch(`/api/pos/sessions/${session.id}/close`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ closingCash: Number(counted) || 0 }),
    })
    const json = await res.json()
    if (json.ok) {
      setSession(null)
      setOrder(null); setLines([])
      await refreshConfig()
    }
  }

  const refreshConfig = async () => {
    if (!configCode) return
    const res = await fetch(`/api/pos/configs/${configCode}`, { headers: authHeaders() })
    setConfig(await res.json())
  }

  const ensureOrder = async (): Promise<OrderRow | null> => {
    if (order) return order
    if (!session || !config) return null
    const res = await fetch('/api/pos/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ sessionId: session.id, configId: config.id }),
    })
    const json = await res.json()
    if (json.ok && json.order) {
      setOrder(json.order)
      setLines([])
      return json.order
    }
    return null
  }

  const addProduct = async (p: ProductRow) => {
    const o = await ensureOrder()
    if (!o) return
    const res = await fetch(`/api/pos/orders/${o.id}/lines`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ productId: p.id, qty: 1 }),
    })
    const json = await res.json()
    if (json.ok) await refreshOrder(o.id)
  }

  const removeLine = async (lineId: string) => {
    if (!order) return
    await fetch(`/api/pos/orders/lines/${lineId}`, { method: 'DELETE', headers: authHeaders() })
    await refreshOrder(order.id)
  }

  const refreshOrder = async (orderId: string) => {
    const res = await fetch(`/api/pos/orders/${orderId}`, { headers: authHeaders() })
    const json = await res.json()
    setOrder(json.order ?? null)
    setLines(Array.isArray(json.lines) ? json.lines : [])
  }

  const handlePay = async (method: PaymentMethodRow, amount: number, tendered?: number) => {
    if (!order) return
    const res = await fetch(`/api/pos/orders/${order.id}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ methodId: method.id, amount, tenderedAmount: tendered }),
    })
    const json = await res.json()
    if (!json.ok) {
      alert(json.error || 'Payment failed')
      return
    }
    if (json.order?.state === 'paid') {
      // Generate receipt + clear cart for the next sale.
      await fetch(`/api/pos/orders/${order.id}/receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({}),
      })
      setOrder(null)
      setLines([])
      setPayModalOpen(false)
    } else {
      await refreshOrder(order.id)
    }
  }

  // ── Render ──────────────────────────────────────────────────

  if (configs.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-foreground/60 text-[13px]">
        No POS configs yet. Create one in <code className="mx-1">/api/v1/pos_configs</code>.
      </div>
    )
  }

  if (!configCode) {
    return (
      <div className="flex h-full items-center justify-center flex-col gap-3">
        <Store className="h-8 w-8 text-foreground/45" />
        <div className="text-[14px] font-semibold">Pick a register</div>
        <div className="grid grid-cols-2 gap-2 max-w-md w-full px-6">
          {configs.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setConfigCode(c.code)}
              className="rounded-lg border border-foreground/15 px-4 py-3 text-left hover:border-foreground/30"
            >
              <div className="text-[13px] font-semibold">{c.name}</div>
              <div className="text-[11px] text-foreground/55">{c.code}</div>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (!session || session.state !== 'opened') {
    return (
      <div className="flex h-full items-center justify-center flex-col gap-3">
        <Lock className="h-8 w-8 text-foreground/45" />
        <div className="text-[14px] font-semibold">Open session — {config?.name}</div>
        <div className="text-[12px] text-foreground/55">Count the cash drawer + enter the amount.</div>
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] text-foreground/55">Opening cash ({config?.currency})</span>
          <input
            type="number"
            inputMode="decimal"
            value={openCashInput}
            onChange={(e) => setOpenCashInput(e.target.value)}
            className="h-9 w-24 px-2 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent text-right tabular-nums focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openSession}
          className="h-10 px-6 rounded-lg text-[13px] font-medium text-white"
          style={{ background: '#16A34A' }}
        >
          Open session
        </button>
      </div>
    )
  }

  const activeCategory = catalog.find((c) => c.id === activeCatId) ?? catalog[0]

  return (
    <div className="flex h-full min-h-0 bg-background">
      {/* Category rail */}
      <aside className="w-56 shrink-0 border-r border-foreground/10 bg-foreground/[0.02] flex flex-col min-h-0">
        <div className="p-2.5 border-b border-foreground/[0.06] flex items-center gap-1.5">
          <Store className="h-3.5 w-3.5 text-foreground/55" />
          <span className="text-[12px] font-semibold truncate">{config?.name}</span>
          <button
            type="button"
            onClick={closeSession}
            className="ms-auto h-6 w-6 rounded-md inline-flex items-center justify-center text-foreground/55 hover:text-foreground hover:bg-foreground/[0.06]"
            title="Close session"
          >
            <LogOut className="h-3 w-3" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-auto p-1 space-y-0.5">
          {catalog.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCatId(c.id)}
              className={[
                'w-full text-left px-3 py-2 rounded-md text-[12.5px]',
                activeCatId === c.id ? 'bg-foreground/[0.08] text-foreground font-semibold' : 'text-foreground/70 hover:bg-foreground/[0.04]',
              ].join(' ')}
            >
              {c.name}
              <span className="ms-2 text-[10px] text-foreground/45">{c.products.length}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Product grid */}
      <main className="flex-1 min-w-0 overflow-auto p-3">
        <div className="grid grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
          {(activeCategory?.products || []).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => addProduct(p)}
              className="aspect-square rounded-xl border border-foreground/10 bg-foreground/[0.025] hover:bg-foreground/[0.05] flex flex-col items-center justify-center p-2 text-center"
            >
              <div className="font-semibold text-[12.5px] text-foreground/85 line-clamp-2">{p.name}</div>
              <div className="text-[11px] text-foreground/55 mt-1">{(config?.currency ?? '')} {p.price.toFixed(2)}</div>
            </button>
          ))}
          {activeCategory && activeCategory.products.length === 0 && (
            <div className="col-span-full text-[12.5px] text-foreground/55 p-6 text-center">
              No products in this category. Add some via the catalog.
            </div>
          )}
        </div>
      </main>

      {/* Cart */}
      <aside className="w-80 shrink-0 border-l border-foreground/10 bg-foreground/[0.015] flex flex-col min-h-0">
        <div className="p-3 border-b border-foreground/[0.06] flex items-center gap-1.5">
          <ShoppingCart className="h-3.5 w-3.5 text-foreground/55" />
          <span className="text-[12.5px] font-semibold">Cart</span>
          {order?.orderNumber && (
            <span className="ms-auto text-[10px] font-mono text-foreground/50">{order.orderNumber}</span>
          )}
        </div>
        <div className="flex-1 min-h-0 overflow-auto">
          {lines.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-foreground/45">
              Tap a product to start an order.
            </div>
          ) : (
            <div className="px-2 py-1.5 space-y-1">
              {lines.map((l) => (
                <div key={l.id} className="rounded-md hover:bg-foreground/[0.04] p-2 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-[12.5px] font-medium text-foreground/85 truncate">{l.productName}</div>
                    <div className="text-[10.5px] text-foreground/55">{Number(l.qty)} × {Number(l.unitPrice).toFixed(2)}</div>
                  </div>
                  <div className="text-[12.5px] font-semibold tabular-nums">{Number(l.totalAmount).toFixed(2)}</div>
                  <button
                    type="button"
                    onClick={() => removeLine(l.id)}
                    className="h-6 w-6 rounded-md inline-flex items-center justify-center text-foreground/45 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="p-3 border-t border-foreground/[0.06] space-y-1 text-[12.5px]">
          <Row label="Subtotal" value={order?.subtotalAmount ?? 0} currency={config?.currency} />
          <Row label="Tax" value={order?.taxAmount ?? 0} currency={config?.currency} />
          <Row label="Total" value={order?.totalAmount ?? 0} currency={config?.currency} bold />
          <button
            type="button"
            disabled={!order || lines.length === 0}
            onClick={() => setPayModalOpen(true)}
            className="w-full h-11 mt-2 rounded-lg text-[13.5px] font-semibold text-white disabled:opacity-40"
            style={{ background: '#16A34A' }}
          >
            Pay
          </button>
        </div>
      </aside>

      {/* Payment modal */}
      {payModalOpen && order && (
        <PaymentModal
          order={order}
          methods={methods}
          currency={config?.currency || 'SAR'}
          onCancel={() => setPayModalOpen(false)}
          onPay={handlePay}
        />
      )}
    </div>
  )
}

// ── Subcomponents ──────────────────────────────────────────────────

const Row: React.FC<{ label: string; value: number; currency?: string; bold?: boolean }> = ({
  label, value, currency, bold,
}) => (
  <div className={`flex items-center justify-between ${bold ? 'font-semibold text-[14px]' : ''}`}>
    <span className="text-foreground/65">{label}</span>
    <span className="tabular-nums">{(currency ?? '')} {value.toFixed(2)}</span>
  </div>
)

const METHOD_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  cash: Banknote, card: CreditCard, wallet: Smartphone,
  voucher: Gift, tab: ClipboardList, bank_transfer: CreditCard, other: ReceiptText,
}

const PaymentModal: React.FC<{
  order: OrderRow
  methods: PaymentMethodRow[]
  currency: string
  onCancel: () => void
  onPay: (m: PaymentMethodRow, amount: number, tendered?: number) => Promise<void>
}> = ({ order, methods, currency, onCancel, onPay }) => {
  const remaining = Math.max(0, Number(order.totalAmount) - Number(order.paidAmount || 0))
  const [selected, setSelected] = React.useState<PaymentMethodRow | null>(methods[0] ?? null)
  const [tendered, setTendered] = React.useState(remaining.toFixed(2))

  React.useEffect(() => { setTendered(remaining.toFixed(2)) }, [remaining])

  const change = selected?.allowsChange ? Math.max(0, Number(tendered) - remaining) : 0

  return (
    <div className="fixed inset-0 bg-black/40 z-[200] flex items-center justify-center p-6">
      <div className="bg-background rounded-2xl shadow-2xl w-full max-w-xl flex flex-col overflow-hidden">
        <header className="flex items-center gap-2 px-5 py-3 border-b border-foreground/[0.06]">
          <div className="text-[14px] font-semibold">Pay {currency} {remaining.toFixed(2)}</div>
          <button type="button" onClick={onCancel} className="ms-auto h-7 w-7 rounded-md inline-flex items-center justify-center text-foreground/55 hover:bg-foreground/[0.06]">
            <X className="h-3.5 w-3.5" />
          </button>
        </header>
        <div className="p-5 space-y-4">
          <div>
            <div className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/45 mb-1.5">Method</div>
            <div className="grid grid-cols-3 gap-2">
              {methods.map((m) => {
                const Icon = METHOD_ICON[m.kind] || ReceiptText
                const active = selected?.id === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelected(m)}
                    className={[
                      'rounded-lg border p-3 flex items-center gap-2',
                      active ? 'border-foreground/40 bg-foreground/[0.05]' : 'border-foreground/10 hover:border-foreground/20',
                    ].join(' ')}
                  >
                    <Icon className="h-3.5 w-3.5" style={{ color: m.color }} />
                    <span className="text-[12.5px] font-medium">{m.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <div className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/45 mb-1.5">Tendered</div>
            <input
              type="number"
              inputMode="decimal"
              value={tendered}
              onChange={(e) => setTendered(e.target.value)}
              className="w-full h-12 px-3 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent text-right tabular-nums text-[16px] focus:outline-none"
            />
            {!selected?.allowsChange && Number(tendered) > remaining && (
              <div className="mt-1 text-[11px] text-amber-700 inline-flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Method "{selected?.name}" doesn't accept change.
              </div>
            )}
            {selected?.allowsChange && Number(tendered) > remaining && (
              <div className="mt-1 text-[12px] text-emerald-700">
                Change: {currency} {change.toFixed(2)}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!selected || Number(tendered) < remaining}
            onClick={() => selected && onPay(selected, remaining, Number(tendered))}
            className="w-full h-12 rounded-lg text-[14px] font-semibold text-white disabled:opacity-40"
            style={{ background: '#16A34A' }}
          >
            Confirm payment
          </button>
        </div>
      </div>
    </div>
  )
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const token = window.localStorage.getItem('authToken')
  return token ? { Authorization: `Bearer ${token}` } : {}
}
