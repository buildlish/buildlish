import { PageHeader } from '@/components/PageHeader'
import { readSession } from '@/lib/session'

export default async function AccountPage() {
  const session = await readSession()
  const me = session!.user

  return (
    <div>
      <PageHeader
        title="Account"
        description="Your personal Buildlish account. Distinct from any workspace."
      />

      <div className="grid lg:grid-cols-[1fr_320px] gap-6 max-w-4xl">
        <section className="space-y-6">
          <Card title="Profile" description="How you appear across the console.">
            <Field label="Email" defaultValue={me.email} type="email" />
            <Field label="Display name" defaultValue="" />
            <button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">Save changes</button>
          </Card>

          <Card title="Security" description="Sign-in credentials and active sessions.">
            <Field label="Current password" type="password" />
            <Field label="New password"     type="password" />
            <button className="h-9 px-4 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Update password</button>
          </Card>

          <Card title="Danger zone" tone="danger" description="Irreversible actions on your personal account.">
            <button className="h-9 px-4 rounded-md border border-red-500/20 text-sm text-red-600 hover:bg-red-500/[0.05]">
              Delete account
            </button>
          </Card>
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-foreground/10 p-5">
            <p className="text-xs uppercase tracking-wider text-foreground/55 mb-2">Sessions</p>
            <p className="text-sm">Current device</p>
            <p className="text-[11px] text-foreground/50 mt-1">Signed in via app.buildlish.com</p>
            <form action="/api/auth/logout" method="post" className="mt-4">
              <button type="submit" className="text-sm text-foreground/70 hover:text-foreground hover:underline">Sign out of this device</button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Card({ title, description, tone, children }: { title: string; description?: string; tone?: 'danger'; children: React.ReactNode }) {
  const border = tone === 'danger' ? 'border-red-500/20' : 'border-foreground/10'
  return (
    <section className={`rounded-xl border ${border} p-6`}>
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {description && <p className="mt-1 text-sm text-foreground/55">{description}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  )
}

function Field({ label, defaultValue = '', type = 'text' }: { label: string; defaultValue?: string; type?: string }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-wider text-foreground/55">{label}</span>
      <input
        type={type}
        defaultValue={defaultValue}
        className="mt-1 block w-full h-10 px-3 rounded-md border border-foreground/15 bg-background focus:border-foreground/40 focus:outline-none"
      />
    </label>
  )
}
