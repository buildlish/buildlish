import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { EmptyState } from '@/components/EmptyState'
import { readSession } from '@/lib/session'
import { getEnvironments } from '@/lib/fixtures'

export default async function DomainsPage() {
  const session = await readSession()
  const envs = getEnvironments(session!.workspace.slug)

  return (
    <div>
      <PageHeader
        title="Domains"
        description="Custom hostnames pointing at an environment. TLS automated via ACME by default."
        actions={<button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">Add domain</button>}
      />

      <section className="mb-8">
        <h2 className="text-sm font-semibold tracking-tight mb-3">Default subdomains</h2>
        <div className="rounded-xl border border-foreground/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">Host</th>
                <th className="text-left font-medium px-4 py-2.5">Environment</th>
                <th className="text-left font-medium px-4 py-2.5">TLS</th>
                <th className="text-right font-medium px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="row-divider">
              {envs.map((e) => (
                <tr key={e.id} className="hover:bg-foreground/[0.02]">
                  <td className="px-4 py-3 mono text-[12px]">{e.publicHost}</td>
                  <td className="px-4 py-3 text-foreground/75">{e.name}</td>
                  <td className="px-4 py-3 text-foreground/65">Platform-managed</td>
                  <td className="px-4 py-3 text-right"><StatusBadge status="active" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold tracking-tight mb-3">Custom domains</h2>
        <EmptyState
          title="No custom domains yet"
          hint="Add your own hostname (acme.com) and we'll handle DNS verification and TLS issuance."
          action={<button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">Add domain</button>}
        />
      </section>
    </div>
  )
}
