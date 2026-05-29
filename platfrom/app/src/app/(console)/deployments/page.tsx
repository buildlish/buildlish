import Link from 'next/link'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { EmptyState } from '@/components/EmptyState'
import { getDeployments, formatDuration } from '@/lib/fixtures'

export default function DeploymentsPage() {
  const deployments = getDeployments()

  return (
    <div>
      <PageHeader
        title="Deployments"
        description="Every rollout across every environment. Click one to see logs and roll back."
        actions={
          <>
            <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Filter</button>
            <button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">New deployment</button>
          </>
        }
      />

      {deployments.length === 0 ? (
        <EmptyState title="No deployments yet" hint="A deployment is created every time you install a module or push new config." />
      ) : (
        <div className="rounded-xl border border-foreground/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">#</th>
                <th className="text-left font-medium px-4 py-2.5">Status</th>
                <th className="text-left font-medium px-4 py-2.5">Environment</th>
                <th className="text-left font-medium px-4 py-2.5">Commit</th>
                <th className="text-left font-medium px-4 py-2.5">Source</th>
                <th className="text-left font-medium px-4 py-2.5">By</th>
                <th className="text-left font-medium px-4 py-2.5">Duration</th>
                <th className="text-right font-medium px-4 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody className="row-divider">
              {deployments.map((d) => (
                <tr key={d.id} className="hover:bg-foreground/[0.02]">
                  <td className="px-4 py-3">
                    <Link href={`/deployments/${d.id}`} className="font-medium hover:underline">#{d.sequence}</Link>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-foreground/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-foreground/30" />
                      {d.environmentSlug}
                    </span>
                  </td>
                  <td className="px-4 py-3 mono text-[12px] text-foreground/65">{d.commitSha ?? '—'}</td>
                  <td className="px-4 py-3 text-foreground/65 capitalize">{d.source}</td>
                  <td className="px-4 py-3 text-foreground/65">{d.actorEmail ?? '—'}</td>
                  <td className="px-4 py-3 text-foreground/65">{formatDuration(d.durationMs)}</td>
                  <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={d.createdAt} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
