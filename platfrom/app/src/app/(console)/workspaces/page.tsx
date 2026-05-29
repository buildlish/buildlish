import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { RelTime } from '@/components/RelTime'
import { readSession } from '@/lib/session'

export default async function WorkspacesPage() {
  const session = await readSession()
  const ws = session!.workspace

  return (
    <div>
      <PageHeader
        title="Workspaces"
        description="Each workspace is one business. Switch between them from the top-left brand mark."
        actions={<button className="btn-brand h-9 px-4 rounded-md text-sm font-medium">New workspace</button>}
      />

      <div className="rounded-xl border border-foreground/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-foreground/[0.02] text-[11px] uppercase tracking-wider text-foreground/55">
            <tr>
              <th className="text-left font-medium px-4 py-2.5">Workspace</th>
              <th className="text-left font-medium px-4 py-2.5">Slug</th>
              <th className="text-left font-medium px-4 py-2.5">Plan</th>
              <th className="text-left font-medium px-4 py-2.5">Status</th>
              <th className="text-right font-medium px-4 py-2.5">Created</th>
            </tr>
          </thead>
          <tbody className="row-divider">
            <tr className="hover:bg-foreground/[0.02]">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-7 w-7 rounded-md bg-gradient-to-br from-brand-indigo to-brand-fuchsia" />
                  <span className="font-medium">{ws.name}</span>
                </div>
              </td>
              <td className="px-4 py-3 mono text-[12px] text-foreground/65">{ws.slug}</td>
              <td className="px-4 py-3 capitalize text-foreground/75">{ws.plan}</td>
              <td className="px-4 py-3"><StatusBadge status="active" /></td>
              <td className="px-4 py-3 text-right text-foreground/55"><RelTime iso={ws.createdAt} /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
