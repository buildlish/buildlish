import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { MetricCard } from '@/components/MetricCard'
import { LogViewer } from '@/components/LogViewer'
import { readSession } from '@/lib/session'
import {
  getEnvironments,
  getDeployments,
  getModuleInstalls,
  getRuntimeLogs,
  formatDuration,
} from '@/lib/fixtures'

export default async function EnvironmentDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await readSession()
  const env = getEnvironments(session!.workspace.slug).find((e) => e.slug === slug)
  if (!env) notFound()

  const deployments = getDeployments().filter((d) => d.environmentId === env.id)
  const installs = getModuleInstalls(env.id)
  const logs = getRuntimeLogs()

  return (
    <div>
      <div className="text-xs text-foreground/45 mb-2">
        <Link href="/environments" className="hover:text-foreground/70">Environments</Link>
        <span className="mx-1.5">/</span>
        <span>{env.slug}</span>
      </div>

      <PageHeader
        title={env.name}
        description={
          <>
            <a href={`https://${env.publicHost}`} target="_blank" rel="noreferrer" className="mono text-foreground/65 hover:underline">
              {env.publicHost} ↗
            </a>
            <span className="text-foreground/30"> · </span>
            <span className="text-foreground/55 capitalize">{env.kind}</span>
            <span className="text-foreground/30"> · </span>
            <span className="text-foreground/55 capitalize">{env.tier}</span>
            <span className="text-foreground/30"> · </span>
            <span className="text-foreground/55">{env.region}</span>
          </>
        }
        actions={
          <>
            <StatusBadge status={env.status} size="md" />
            {env.status === 'sleeping' && (
              <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Wake</button>
            )}
            <button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">Deploy</button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard label="Deployments (30d)" value={deployments.length} hint="Last 30 days" />
        <MetricCard label="Active modules" value={env.installedModuleCount} hint={`${installs.filter(i => i.status === 'pending').length} pending update`} />
        <MetricCard
          label="Last deploy"
          value={env.lastDeployedAt ? <RelTime iso={env.lastDeployedAt} /> : '—'}
          hint={deployments[0]?.actorEmail ?? '—'}
        />
        <MetricCard label="Tier" value={<span className="capitalize">{env.tier}</span>} hint="Change in settings" />
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6">
        <div className="space-y-8 min-w-0">
          <section>
            <SectionTitle title="Recent deployments" hint={`${deployments.length} total`} actionHref="/deployments" actionLabel="View all" />
            <div className="rounded-xl border border-foreground/10 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">#</th>
                    <th className="text-left font-medium px-4 py-2.5">Status</th>
                    <th className="text-left font-medium px-4 py-2.5">Commit</th>
                    <th className="text-left font-medium px-4 py-2.5">Duration</th>
                    <th className="text-right font-medium px-4 py-2.5">When</th>
                  </tr>
                </thead>
                <tbody className="row-divider">
                  {deployments.map((d) => (
                    <tr key={d.id} className="hover:bg-foreground/[0.02]">
                      <td className="px-4 py-3">
                        <Link href={`/deployments/${d.id}`} className="font-medium hover:underline">#{d.sequence}</Link>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                      <td className="px-4 py-3 mono text-[12px] text-foreground/65">{d.commitSha ?? '—'}</td>
                      <td className="px-4 py-3 text-foreground/65">{formatDuration(d.durationMs)}</td>
                      <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={d.createdAt} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <SectionTitle title="Runtime logs" hint="Last 10 minutes" actionHref="/logs" actionLabel="Open full log viewer" />
            <LogViewer lines={logs} height={420} />
          </section>
        </div>

        <aside className="space-y-6">
          <section>
            <SectionTitle title="Installed modules" hint={`${installs.length} active`} />
            <div className="rounded-xl border border-foreground/10 divide-y divide-foreground/[0.06]">
              {installs.map((mi) => (
                <div key={mi.id} className="flex items-center justify-between px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{mi.moduleName}</p>
                    <p className="mono text-[11px] text-foreground/55">{mi.installedVersion}{mi.installedVersion !== mi.targetVersion && <span className="text-foreground/40"> → {mi.targetVersion}</span>}</p>
                  </div>
                  <StatusBadge status={mi.status} />
                </div>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle title="Connection" />
            <div className="rounded-xl border border-foreground/10 p-4 text-sm space-y-2">
              <KV k="Runtime URL" v={<span className="mono text-[11px] break-all text-foreground/70">{env.runtimeUrl}</span>} />
              <KV k="Region" v={env.region} />
              <KV k="Tier" v={<span className="capitalize">{env.tier}</span>} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function SectionTitle({ title, hint, actionHref, actionLabel }: { title: string; hint?: string; actionHref?: string; actionLabel?: string }) {
  return (
    <div className="flex items-end justify-between mb-3">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {hint && <p className="text-xs text-foreground/50 mt-0.5">{hint}</p>}
      </div>
      {actionHref && (
        <Link href={actionHref} className="text-xs text-foreground/55 hover:text-foreground">
          {actionLabel} →
        </Link>
      )}
    </div>
  )
}

function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-foreground/50 text-xs">{k}</span>
      <span className="text-foreground/85 text-right truncate min-w-0">{v}</span>
    </div>
  )
}
