'use client'

import React from 'react'
import { User, Package, RotateCcw, Gift, LogOut, ChevronRight, Search } from 'lucide-react'

/**
 * CustomerPortalView — admin-side preview / embed for the
 * customer portal. The PRIMARY surface is the storefront SDK's
 * <Account /> component; this view exists so merchants can:
 *   • Preview what their shoppers see
 *   • Use the same routes from a customer-service agent's screen
 *     (helping a customer over the phone)
 *
 * Tabs: Profile / Orders / Returns / Gift cards. All data lives
 * behind the same `/store/account/*` routes used by the public
 * storefront.
 */
type Tab = 'profile' | 'orders' | 'returns' | 'gift_cards'

export const CustomerPortalView: React.FC = () => {
  const [tab, setTab] = React.useState<Tab>('orders')
  const [me, setMe] = React.useState<any | null>(null)
  const [orders, setOrders] = React.useState<any[]>([])
  const [returns, setReturns] = React.useState<any[]>([])
  const [giftCode, setGiftCode] = React.useState('')
  const [giftBalance, setGiftBalance] = React.useState<any | null>(null)
  const [giftError, setGiftError] = React.useState<string | null>(null)

  React.useEffect(() => {
    void fetch('/store/account/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then(setMe)
    void fetch('/store/account/orders', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setOrders(j?.data ?? []))
    void fetch('/store/account/returns', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => setReturns(j?.data ?? []))
  }, [])

  const checkGiftBalance = async () => {
    setGiftError(null); setGiftBalance(null)
    if (!giftCode.trim()) return
    const res = await fetch(`/store/account/gift-cards/${encodeURIComponent(giftCode.trim())}`, { credentials: 'include' })
    if (!res.ok) { setGiftError('Not found'); return }
    setGiftBalance(await res.json())
  }

  return (
    <div className="flex h-full min-h-0 bg-background">
      <aside className="w-60 shrink-0 border-r border-foreground/10 bg-foreground/[0.02] p-3 flex flex-col gap-1">
        <div className="px-2 py-3 mb-1">
          <div className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/45">Signed in as</div>
          <div className="text-[13px] font-semibold text-foreground/85 truncate">
            {me ? `${me.firstName ?? ''} ${me.lastName ?? ''}`.trim() || me.email : 'Guest'}
          </div>
          {me?.email && <div className="text-[11px] text-foreground/55 truncate">{me.email}</div>}
        </div>
        <SideBtn icon={<User className="h-3.5 w-3.5" />} active={tab === 'profile'}     onClick={() => setTab('profile')}>Profile</SideBtn>
        <SideBtn icon={<Package className="h-3.5 w-3.5" />} active={tab === 'orders'}   onClick={() => setTab('orders')}>Orders</SideBtn>
        <SideBtn icon={<RotateCcw className="h-3.5 w-3.5" />} active={tab === 'returns'} onClick={() => setTab('returns')}>Returns</SideBtn>
        <SideBtn icon={<Gift className="h-3.5 w-3.5" />} active={tab === 'gift_cards'} onClick={() => setTab('gift_cards')}>Gift cards</SideBtn>
        <div className="flex-1" />
        <button
          type="button"
          onClick={() => { document.cookie = 'customer_token=; max-age=0; path=/'; window.location.reload() }}
          className="px-2 h-8 rounded-md text-[12px] text-foreground/55 hover:text-foreground hover:bg-foreground/[0.04] inline-flex items-center gap-1.5"
        >
          <LogOut className="h-3 w-3" /> Sign out
        </button>
      </aside>

      <main className="flex-1 min-w-0 overflow-auto p-6">
        {tab === 'profile' && (
          <div className="max-w-lg space-y-3">
            <h2 className="text-[16px] font-semibold">Profile</h2>
            <Field label="Email">{me?.email}</Field>
            <Field label="Name">{`${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim() || '—'}</Field>
            <Field label="Phone">{me?.phone ?? '—'}</Field>
          </div>
        )}

        {tab === 'orders' && (
          <div>
            <h2 className="text-[16px] font-semibold mb-3">Orders</h2>
            {orders.length === 0 && <div className="text-[12.5px] text-foreground/55">No orders yet.</div>}
            <div className="space-y-2">
              {orders.map((o) => (
                <div key={o.id} className="rounded-lg border border-foreground/10 p-3 flex items-center gap-3 hover:border-foreground/20">
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-semibold text-foreground/85">Order {o.orderNumber || o.id.slice(0, 8)}</div>
                    <div className="text-[11px] text-foreground/55">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ''} · {o.state}</div>
                  </div>
                  <div className="text-[13.5px] font-semibold tabular-nums">{Number(o.totalAmount ?? 0).toFixed(2)}</div>
                  <ChevronRight className="h-3 w-3 text-foreground/45" />
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'returns' && (
          <div>
            <h2 className="text-[16px] font-semibold mb-3">Returns</h2>
            {returns.length === 0 && <div className="text-[12.5px] text-foreground/55">No returns.</div>}
            <div className="space-y-2">
              {returns.map((r) => (
                <div key={r.id} className="rounded-lg border border-foreground/10 p-3">
                  <div className="text-[13px] font-semibold">{r.rmaNumber || r.id.slice(0, 8)}</div>
                  <div className="text-[11px] text-foreground/55">{r.state} · created {new Date(r.createdAt).toLocaleDateString()}</div>
                  {r.refundAmount > 0 && (
                    <div className="text-[11.5px] text-emerald-700 mt-1">Refund: {Number(r.refundAmount).toFixed(2)} {r.refundCurrency}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'gift_cards' && (
          <div className="max-w-lg">
            <h2 className="text-[16px] font-semibold mb-3">Gift cards</h2>
            <div className="rounded-lg border border-foreground/10 p-4 space-y-3">
              <div className="text-[12.5px] text-foreground/65">Look up balance for any gift card code.</div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/45" />
                  <input
                    value={giftCode}
                    onChange={(e) => setGiftCode(e.target.value)}
                    placeholder="GC-XXXX-XXXX-XXXX"
                    className="w-full h-9 pl-8 pr-2 rounded-md bg-foreground/[0.04] focus:bg-background focus:border-foreground/15 border border-transparent font-mono uppercase text-[12.5px] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={checkGiftBalance}
                  className="h-9 px-3 rounded-md bg-foreground text-background text-[12px] font-medium"
                >
                  Check balance
                </button>
              </div>
              {giftError && <div className="text-[12px] text-red-600">{giftError}</div>}
              {giftBalance && (
                <div className="text-[14px] font-semibold text-emerald-700 mt-2">
                  {Number(giftBalance.remainingAmount).toFixed(2)} {giftBalance.currency}
                  <span className="ms-2 text-[11px] text-foreground/55 font-normal">({giftBalance.status})</span>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <div className="text-[10.5px] uppercase tracking-wider font-semibold text-foreground/45">{label}</div>
    <div className="mt-0.5 text-[13.5px] text-foreground/85">{children}</div>
  </div>
)

const SideBtn: React.FC<{ icon: React.ReactNode; active: boolean; onClick: () => void; children: React.ReactNode }> = ({ icon, active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={[
      'flex items-center gap-2 px-2 h-8 rounded-md text-[12.5px]',
      active ? 'bg-foreground/[0.08] text-foreground font-semibold' : 'text-foreground/65 hover:text-foreground hover:bg-foreground/[0.04]',
    ].join(' ')}
  >
    {icon}
    {children}
  </button>
)
