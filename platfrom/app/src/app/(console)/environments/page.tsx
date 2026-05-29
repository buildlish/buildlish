import Link from 'next/link'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { readSession } from '@/lib/session'
import { getEnvironments } from '@/lib/fixtures'

export default async function EnvironmentsPage() {
  const session = await readSession()
  const envs = getEnvironments(session!.workspace.slug)

  return (
    <div>
      <PageHeader
        title="Environments"
        description="Isolated Buildlish runtimes. Each gets its own subdomain, schema, and module set."
        actions={<button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">New environment</button>}
      />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {envs.map((e) => (
          <Link
            key={e.id}
            href={`/environments/${e.slug}`}
            className="group rounded-xl border border-foreground/10 p-5 hover:border-foreground/25 transition-colors block"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold tracking-tight">{e.name}</h2>
                  <span className="text-[10px] uppercase tracking-wider text-foreground/45 px-1.5 py-0.5 rounded border border-foreground/10">
                    {e.kind}
                  </span>
                </div>
                <a
                  href={`https://${e.publicHost}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 mono text-[12px] text-foreground/55 hover:text-foreground hover:underline"
                  onClick={(ev) => ev.stopPropagation()}
                >
                  {e.publicHost} ↗
                </a>
              </div>
              <StatusBadge status={e.status} />
            </div>

            <dl className="mt-6 grid grid-cols-3 gap-2 text-[12px]">
              <Stat label="Tier"     value={<span className="capitalize">{e.tier}</span>} />
              <Stat label="Region"   value={e.region} />
              <Stat label="Modules"  value={e.installedModuleCount} />
            </dl>

            <div className="mt-5 pt-4 border-t border-foreground/[0.06] flex items-center justify-between text-[12px] text-foreground/55">
              <span>
                Last deploy <span className="text-foreground/80"><RelTime iso={e.lastDeployedAt} /></span>
              </span>
              <span className="text-foreground/40 group-hover:text-foreground transition-colors">Manage →</span>
            </div>
          </Link>
        ))}

        <Link
          href="/environments/new"
          className="rounded-xl border border-dashed border-foreground/15 p-5 flex flex-col items-center justify-center text-center text-foreground/55 hover:border-foreground/35 hover:text-foreground transition-colors min-h-[200px]"
        >
          <div className="h-9 w-9 rounded-full border border-foreground/15 flex items-center justify-center text-lg">+</div>
          <p className="mt-3 text-sm font-medium">New environment</p>
          <p className="mt-1 text-xs text-foreground/45 max-w-[200px]">Production, staging, or a preview environment for a branch.</p>
        </Link>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-foreground/45">{label}</dt>
      <dd className="mt-0.5 text-foreground/85">{value}</dd>
    </div>
  )
}
