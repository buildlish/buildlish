import { PageHeader } from '@/components/PageHeader'
import { RelTime } from '@/components/RelTime'
import { getActivity } from '@/lib/fixtures'

const ACTION_TONE: Record<string, string> = {
  deployment: 'var(--brand-indigo)',
  module:     'var(--brand-cyan)',
  domain:     'var(--brand-violet)',
  member:     '#10b981',
  environment:'var(--brand-fuchsia)',
}

function tone(action: string) {
  const key = action.split('.')[0]
  return ACTION_TONE[key] ?? 'var(--status-muted)'
}

export default function ActivityPage() {
  const events = getActivity()

  return (
    <div>
      <PageHeader
        title="Activity"
        description="Every control-plane event in this workspace, append-only."
        actions={
          <>
            <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Filter</button>
            <button className="h-9 px-3 rounded-md border border-foreground/15 text-sm hover:bg-foreground/[0.04]">Export CSV</button>
          </>
        }
      />

      <ul className="relative pl-6 space-y-5">
        <span className="absolute left-[7px] top-2 bottom-2 w-px bg-foreground/10" />
        {events.map((e) => (
          <li key={e.id} className="relative">
            <span
              className="absolute left-[-22px] top-1.5 h-3 w-3 rounded-full border-2 border-background"
              style={{ background: tone(e.action) }}
            />
            <div className="rounded-xl border border-foreground/10 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-foreground/85">{e.summary}</p>
                  <p className="mt-1 text-[11px] text-foreground/50">
                    <span className="mono">{e.action}</span>
                    {e.subjectKind && <span> · {e.subjectKind}</span>}
                    <span> · {e.actor}</span>
                  </p>
                </div>
                <span className="text-[11px] text-foreground/55 shrink-0"><RelTime iso={e.ts} /></span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
