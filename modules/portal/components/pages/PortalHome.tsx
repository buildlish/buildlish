import React from 'react'
import { useCurrentUser } from '@/core/AppContext'
import { Sparkles, ShieldCheck, Workflow, Globe2 } from 'lucide-react'

export const PortalHome: React.FC = () => {
  const user = useCurrentUser()
  const name = user?.displayName || user?.username || user?.email || 'there'

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-xl border border-emerald-200/60 dark:border-emerald-900/40 bg-white dark:bg-zinc-950 p-6">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs uppercase tracking-wide mb-2">
          <Sparkles className="h-3.5 w-3.5" /> Welcome
        </div>
        <h1 className="text-2xl font-semibold">Hello, {name}.</h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          You're signed in to the Portal shell. This shell mounted because the persona
          system matched your user against a persona whose <code className="px-1 rounded bg-muted">shellCode</code> is{' '}
          <code className="px-1 rounded bg-muted">portal</code>. Admins for this same tenant see
          an entirely different shell at the same URL.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card icon={ShieldCheck} title="Same auth, different UI">
          The JWT carried the resolved persona; the frontend looked it up in
          PersonaShellRegistry and mounted this shell. Zero hardcoded user types.
        </Card>
        <Card icon={Workflow} title="Pure-data audiences">
          Operators define personas as rows. Add a persona row, refresh, and a whole
          new audience starts using a different shell — or the same shell with scoped
          view overrides.
        </Card>
        <Card icon={Globe2} title="Subdomain & custom domain">
          A persona can force-bind to <code className="px-1 rounded bg-muted">{'{sub}'}.{'{tenant}'}.buildlish.com</code>{' '}
          or to a customer-owned domain via the PersonaDomain table.
        </Card>
      </div>
    </div>
  )
}

const Card: React.FC<{
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
}> = ({ icon: Icon, title, children }) => (
  <div className="rounded-lg border border-emerald-200/60 dark:border-emerald-900/40 bg-white dark:bg-zinc-950 p-4">
    <div className="h-8 w-8 rounded-md bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center mb-3">
      <Icon className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
    </div>
    <div className="font-medium text-sm mb-1">{title}</div>
    <p className="text-xs text-muted-foreground leading-relaxed">{children}</p>
  </div>
)
