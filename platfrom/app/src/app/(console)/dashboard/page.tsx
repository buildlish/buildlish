import Link from 'next/link'
import { PageHeader } from '@/components/PageHeader'
import { MetricCard } from '@/components/MetricCard'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { readSession } from '@/lib/session'
import { getEnvironments, getDeployments, getActivity, formatDuration } from '@/lib/fixtures'

export default async function DashboardPage() {
  const session = await readSession()
  const workspace = session!.workspace

  const envs = getEnvironments(workspace.slug)
  const deployments = getDeployments()
  const activity = getActivity().slice(0, 6)

  const recentSuccess = deployments.filter((d) => d.status === 'succeeded').length
  const runningEnvs = envs.filter((e) => e.status === 'running').length

  return (
    <div>
      <PageHeader
        title={workspace.name}
        description={
          <>
            <span className="mono text-foreground/65">{workspace.slug}.buildlish.app</span>
            <span className="text-foreground/30"> · </span>
            <span className="capitalize">{workspace.plan} plan</span>
          </>
        }
        actions={
          <>
            <Link href="/environments" className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04] flex items-center">View environments</Link>
            <Link href="/deployments" className="btn-brand h-9 px-4 rounded-md text-sm font-medium flex items-center">Deploy</Link>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard label="Environments" value={`${runningEnvs}/${envs.length}`} hint="Running / total" href="/environments" />
        <MetricCard label="Deployments (30d)" value={deployments.length} hint={`${recentSuccess} succeeded`} trend={{ delta: '+18%', positive: true }} href="/deployments" />
        <MetricCard label="Members" value="1" hint="Just you — invite teammates" href="/members" />
        <MetricCard label="Plan" value={<span className="capitalize">{workspace.plan}</span>} hint="Upgrade for dedicated infra" href="/billing" tone="ambient" />
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6">
        <section>
          <div className="flex items-end justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Environments</h2>
              <p className="text-xs text-foreground/50 mt-0.5">Status and last deploy.</p>
            </div>
            <Link href="/environments" className="text-xs text-foreground/55 hover:text-foreground">Manage →</Link>
          </div>
          <div className="rounded-xl border border-foreground/10 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
                <tr>
                  <th className="text-left font-medium px-4 py-2.5">Environment</th>
                  <th className="text-left font-medium px-4 py-2.5">Status</th>
                  <th className="text-left font-medium px-4 py-2.5">Host</th>
                  <th className="text-right font-medium px-4 py-2.5">Last deploy</th>
                </tr>
              </thead>
              <tbody className="row-divider">
                {envs.map((e) => (
                  <tr key={e.id} className="hover:bg-foreground/[0.02]">
                    <td className="px-4 py-3">
                      <Link href={`/environments/${e.slug}`} className="font-medium hover:underline">{e.name}</Link>
                      <span className="ml-2 text-[10px] uppercase tracking-wider text-foreground/45">{e.kind}</span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={e.status} /></td>
                    <td className="px-4 py-3 mono text-[12px] text-foreground/65 truncate max-w-[260px]">{e.publicHost}</td>
                    <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={e.lastDeployedAt} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex items-end justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Recent deployments</h2>
              <p className="text-xs text-foreground/50 mt-0.5">Across all environments.</p>
            </div>
            <Link href="/deployments" className="text-xs text-foreground/55 hover:text-foreground">View all →</Link>
          </div>
          <div className="rounded-xl border border-foreground/10 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
                <tr>
                  <th className="text-left font-medium px-4 py-2.5">#</th>
                  <th className="text-left font-medium px-4 py-2.5">Status</th>
                  <th className="text-left font-medium px-4 py-2.5">Env</th>
                  <th className="text-left font-medium px-4 py-2.5">Duration</th>
                  <th className="text-right font-medium px-4 py-2.5">When</th>
                </tr>
              </thead>
              <tbody className="row-divider">
                {deployments.slice(0, 5).map((d) => (
                  <tr key={d.id} className="hover:bg-foreground/[0.02]">
                    <td className="px-4 py-3"><Link href={`/deployments/${d.id}`} className="font-medium hover:underline">#{d.sequence}</Link></td>
                    <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                    <td className="px-4 py-3 text-foreground/65">{d.environmentSlug}</td>
                    <td className="px-4 py-3 text-foreground/65">{formatDuration(d.durationMs)}</td>
                    <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={d.createdAt} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-6">
          <section className="rounded-xl border border-foreground/10 p-5 ambient-strip">
            <h3 className="text-sm font-semibold tracking-tight">Get started</h3>
            <p className="mt-1 text-xs text-foreground/55">A handful of steps to launch your first env.</p>
            <ol className="mt-4 space-y-2 text-sm">
              {[
                ['Create a production environment', '/environments'],
                ['Install the modules you want', '/environments'],
                ['Deploy', '/deployments'],
                ['Add a custom domain', '/domains'],
                ['Invite a teammate', '/members'],
              ].map(([step, href], i) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="mt-0.5 h-4 w-4 rounded-full border border-foreground/15 flex items-center justify-center text-[10px] text-foreground/55">{i + 1}</span>
                  <Link href={href} className="text-foreground/75 hover:text-foreground hover:underline">{step}</Link>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <div className="flex items-end justify-between mb-3">
              <h3 className="text-sm font-semibold tracking-tight">Activity</h3>
              <Link href="/activity" className="text-xs text-foreground/55 hover:text-foreground">View all →</Link>
            </div>
            <ul className="rounded-xl border border-foreground/10 row-divider">
              {activity.map((a) => (
                <li key={a.id} className="px-4 py-3 text-sm">
                  <p className="text-foreground/85">{a.summary}</p>
                  <p className="mt-1 text-[11px] text-foreground/50">
                    {a.actor} · <RelTime iso={a.ts} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
