import { PageHeader } from '@/components/PageHeader'
import { MetricCard } from '@/components/MetricCard'
import { readSession } from '@/lib/session'

const PLANS = [
  { code: 'free',     name: 'Free',     price: '$0',   sub: '/mo', bullets: ['1 env', 'Sleeps when idle', 'Community support'] },
  { code: 'starter',  name: 'Starter',  price: '$29',  sub: '/mo', bullets: ['3 envs', 'Custom domain', 'Email support'] },
  { code: 'growth',   name: 'Growth',   price: '$99',  sub: '/mo', bullets: ['Dedicated runtimes', 'SSO', 'Audit retention'] },
  { code: 'business', name: 'Business', price: '$299', sub: '/mo', bullets: ['Isolated VMs', 'Multi-region', 'BYO key', 'SLA'] },
]

export default async function BillingPage() {
  const session = await readSession()
  const plan = session!.workspace.plan

  return (
    <div>
      <PageHeader
        title="Billing"
        description="Plan, payment method, invoices, and usage."
        actions={<button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Manage in Stripe</button>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard label="Current plan" value={<span className="capitalize">{plan}</span>} hint="Switch plans anytime" tone="ambient" />
        <MetricCard label="Seats" value="1 / 3" hint="Free plan limit" />
        <MetricCard label="Compute (this period)" value="0.0 h" hint="Resets in 23 days" />
        <MetricCard label="Next invoice" value="$0.00" hint="—" />
      </div>

      <section className="mb-10">
        <h2 className="text-sm font-semibold tracking-tight mb-3">Plans</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLANS.map((p) => {
            const active = p.code === plan
            return (
              <div
                key={p.code}
                className={`rounded-xl border p-5 transition-colors ${active ? 'border-foreground/40 bg-foreground/[0.02]' : 'border-foreground/10 hover:border-foreground/25'}`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  {active && <span className="text-[10px] uppercase tracking-wider text-foreground/55 px-1.5 py-0.5 rounded border border-foreground/15">Current</span>}
                </div>
                <p className="mt-2 text-2xl font-semibold">{p.price}<span className="text-sm font-normal text-foreground/50">{p.sub}</span></p>
                <ul className="mt-4 space-y-1.5 text-sm text-foreground/70">
                  {p.bullets.map((b) => <li key={b}>· {b}</li>)}
                </ul>
                {!active && (
                  <button className="mt-5 w-full h-9 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">
                    {p.code === 'free' ? 'Downgrade' : 'Upgrade'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold tracking-tight mb-3">Invoices</h2>
        <div className="rounded-xl border border-dashed border-foreground/15 p-10 text-center text-sm text-foreground/55">
          No invoices yet. They'll appear here at the end of your first billing period.
        </div>
      </section>
    </div>
  )
}
