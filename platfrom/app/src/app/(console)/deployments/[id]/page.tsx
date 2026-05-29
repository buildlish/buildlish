import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { LogViewer } from '@/components/LogViewer'
import { getDeployment, getBuildLogs, formatDuration } from '@/lib/fixtures'

export default async function DeploymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const deployment = getDeployment(id)
  if (!deployment) notFound()

  const logs = getBuildLogs(deployment.id)

  return (
    <div>
      <div className="text-xs text-foreground/45 mb-2">
        <Link href="/deployments" className="hover:text-foreground/70">Deployments</Link>
        <span className="mx-1.5">/</span>
        <span>#{deployment.sequence}</span>
      </div>

      <PageHeader
        title={`Deployment #${deployment.sequence}`}
        description={`${deployment.environmentSlug} · triggered by ${deployment.actorEmail ?? 'system'} via ${deployment.source}`}
        actions={
          <>
            <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Rollback</button>
            <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Redeploy</button>
          </>
        }
      />

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-5 min-w-0">
          <div className="flex items-center gap-3">
            <StatusBadge status={deployment.status} size="md" />
            <span className="text-sm text-foreground/55">
              Duration: <span className="text-foreground">{formatDuration(deployment.durationMs)}</span>
            </span>
            <span className="text-sm text-foreground/55">
              Started: <span className="text-foreground"><RelTime iso={deployment.createdAt} /></span>
            </span>
            {deployment.finishedAt && (
              <span className="text-sm text-foreground/55">
                Finished: <span className="text-foreground"><RelTime iso={deployment.finishedAt} /></span>
              </span>
            )}
          </div>

          <section>
            <h2 className="text-[11px] uppercase tracking-wider text-foreground/55 mb-2">Build &amp; rollout</h2>
            <LogViewer lines={logs} height={520} />
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-foreground/10 p-4">
            <h3 className="text-[11px] uppercase tracking-wider text-foreground/55 mb-3">Details</h3>
            <dl className="space-y-2 text-sm">
              <Detail term="Environment" def={<Link className="hover:underline" href={`/environments/${deployment.environmentSlug}`}>{deployment.environmentSlug}</Link>} />
              <Detail term="Commit" def={<span className="mono">{deployment.commitSha ?? '—'}</span>} />
              <Detail term="Source" def={<span className="capitalize">{deployment.source}</span>} />
              <Detail term="Trigger" def={deployment.trigger.replace(/_/g, ' ')} />
              <Detail term="By" def={deployment.actorEmail ?? '—'} />
            </dl>
          </section>

          <section className="rounded-xl border border-foreground/10 p-4">
            <h3 className="text-[11px] uppercase tracking-wider text-foreground/55 mb-3">Module versions</h3>
            <ul className="space-y-1.5 text-sm">
              {Object.entries(deployment.moduleVersions).map(([code, version]) => (
                <li key={code} className="flex items-center justify-between">
                  <span className="text-foreground/80">{code}</span>
                  <span className="mono text-[12px] text-foreground/60">{version}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-foreground/10 p-4">
            <h3 className="text-[11px] uppercase tracking-wider text-foreground/55 mb-3">Artifact</h3>
            <p className="mono text-[11px] text-foreground/60 break-all">
              ghcr.io/buildlish/runtime@sha256:{deployment.commitSha ?? '—'}…
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Detail({ term, def }: { term: string; def: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-foreground/50 text-xs">{term}</dt>
      <dd className="text-foreground/85 text-right truncate">{def}</dd>
    </div>
  )
}
