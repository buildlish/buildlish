const PLANS = [
  { code: 'free',       name: 'Free',       price: '$0',   sub: 'forever',  bullets: ['1 workspace', '1 dev env', 'Sleeps when idle', 'Community support'] },
  { code: 'starter',    name: 'Starter',    price: '$29',  sub: 'per month',bullets: ['3 environments', 'Custom domain', 'Scheduled tasks', 'Email support'] },
  { code: 'growth',     name: 'Growth',     price: '$99',  sub: 'per month',bullets: ['Dedicated runtimes', 'SSO', 'Audit retention', 'Priority email'] },
  { code: 'business',   name: 'Business',   price: '$299', sub: 'per month',bullets: ['Isolated VMs', 'Multi-region', 'BYO key', 'SLA-backed'] },
  { code: 'enterprise', name: 'Enterprise', price: 'Custom', sub: 'contact us', bullets: ['Dedicated SE', 'On-prem option', 'Custom DPA', 'Custom SLA'] },
]

export default function PricingPage() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">Pricing</h1>
      <p className="mt-3 text-foreground/60 text-center max-w-xl mx-auto">
        Start free. Add seats, environments, and dedicated infra as you grow.
      </p>
      <div className="mt-12 grid md:grid-cols-3 lg:grid-cols-5 gap-4">
        {PLANS.map((p) => (
          <div key={p.code} className="rounded-2xl border border-foreground/10 p-6 hover:border-foreground/25 transition-colors">
            <h2 className="text-base font-semibold tracking-tight">{p.name}</h2>
            <p className="mt-2 text-2xl font-semibold">{p.price}<span className="text-sm font-normal text-foreground/50"> / {p.sub}</span></p>
            <ul className="mt-4 space-y-1.5 text-sm text-foreground/70">
              {p.bullets.map((b) => <li key={b}>• {b}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
