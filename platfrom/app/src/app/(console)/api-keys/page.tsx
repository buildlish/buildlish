import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { getApiKeys } from '@/lib/fixtures'

export default function ApiKeysPage() {
  const keys = getApiKeys()

  return (
    <div>
      <PageHeader
        title="API keys"
        description="Programmatic access for the CLI, the SDK, CI, and integrations. Full secret is shown once at creation."
        actions={<button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">New key</button>}
      />

      <div className="rounded-xl border border-foreground/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
            <tr>
              <th className="text-left font-medium px-4 py-2.5">Name</th>
              <th className="text-left font-medium px-4 py-2.5">Prefix</th>
              <th className="text-left font-medium px-4 py-2.5">Scope</th>
              <th className="text-left font-medium px-4 py-2.5">Status</th>
              <th className="text-left font-medium px-4 py-2.5">Last used</th>
              <th className="text-right font-medium px-4 py-2.5">Created</th>
            </tr>
          </thead>
          <tbody className="row-divider">
            {keys.map((k) => (
              <tr key={k.id} className="hover:bg-foreground/[0.02]">
                <td className="px-4 py-3 font-medium">{k.name}</td>
                <td className="px-4 py-3 mono text-[12px] text-foreground/65">{k.prefix}…</td>
                <td className="px-4 py-3 text-foreground/65">
                  <span className="capitalize">{k.scope}</span>
                  {k.scope === 'environment' && <span className="text-foreground/40"> · {k.scopeLabel}</span>}
                </td>
                <td className="px-4 py-3"><StatusBadge status={k.status} /></td>
                <td className="px-4 py-3 text-foreground/65"><RelTime iso={k.lastUsedAt} /></td>
                <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={k.createdAt} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
