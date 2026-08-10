import { cookies } from 'next/headers'
import { buildlish } from '@/lib/client'
import { money } from '@/lib/format'
import Link from 'next/link'

export default async function AccountPage() {
  const cookieJar = await cookies()
  const cookieHeader = cookieJar.getAll().map((c) => `${c.name}=${c.value}`).join('; ')
  const me = await buildlish.account.me(cookieHeader)
  const { data: orders } = me ? await buildlish.account.orders(cookieHeader) : { data: [] }
  const { data: returns } = me ? await buildlish.account.returns(cookieHeader) : { data: [] }

  if (!me) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <p className="mt-2 text-[color:var(--muted)]">You need an account to view orders and returns.</p>
        <p className="mt-4 text-xs text-[color:var(--muted)]">
          The reference storefront defers auth to the gateway. Wire up your auth flow + drop a <code>customer_token</code> cookie.
        </p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 grid md:grid-cols-3 gap-6">
      <aside className="space-y-1">
        <div className="font-semibold">{String(me.firstName ?? '')} {String(me.lastName ?? '')}</div>
        <div className="text-sm text-[color:var(--muted)]">{String(me.email ?? '')}</div>
      </aside>
      <div className="md:col-span-2 space-y-6">
        <section>
          <h2 className="font-semibold mb-2">Recent orders</h2>
          {orders.length === 0
            ? <div className="text-sm text-[color:var(--muted)]">No orders yet.</div>
            : <ul className="space-y-2">
                {orders.slice(0, 10).map((o: any) => (
                  <li key={o.id} className="p-3 rounded-lg border border-[color:var(--border)] flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">Order {o.orderNumber || o.id.slice(0, 8)}</div>
                      <div className="text-xs text-[color:var(--muted)]">{o.state}</div>
                    </div>
                    <div className="text-sm font-semibold tabular-nums">{money(Number(o.totalAmount ?? 0), o.currencyCode || 'USD')}</div>
                  </li>
                ))}
              </ul>}
        </section>

        <section>
          <h2 className="font-semibold mb-2">Returns</h2>
          {returns.length === 0
            ? <div className="text-sm text-[color:var(--muted)]">No returns yet.</div>
            : <ul className="space-y-2">
                {returns.map((r: any) => (
                  <li key={r.id} className="p-3 rounded-lg border border-[color:var(--border)]">
                    <div className="text-sm font-medium">{r.rmaNumber || r.id.slice(0, 8)}</div>
                    <div className="text-xs text-[color:var(--muted)]">{r.state}</div>
                  </li>
                ))}
              </ul>}
        </section>
      </div>
    </div>
  )
}
