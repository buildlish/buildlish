import React, { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useViewData } from '../shared/useViewData'

/**
 * StreamView / InboxView — reverse-chronological activity feed.
 *
 * Same shape as TimelineView/ActivityView but optimised for "what just
 * happened" scrolling rather than per-row detail. Each entry shows
 * actor + action + time + a single-line description.
 *
 *   actorField   — user FK / name
 *   timeField    — datetime
 *   titleField   — short summary
 *   descriptionField (optional)
 *   iconField (optional) — emoji or icon name
 *   colorField (optional) — drives left-stripe accent
 */
interface Props { definition: any; token: string; onNavigate?: (target: 'list' | 'form', id?: string) => void }

export const StreamView: React.FC<Props> = ({ definition, token, onNavigate }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  const actorField = definition?.actorField || 'createdBy'
  const timeField = definition?.timeField || 'createdAt'
  const titleField = definition?.titleField || 'name'
  const descField = definition?.descriptionField
  const iconField = definition?.iconField
  const colorField = definition?.colorField

  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => new Date(b[timeField]).getTime() - new Date(a[timeField]).getTime())
  }, [rows, timeField])

  if (isLoading) return <C><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</C>
  if (error) return <C className="text-destructive">{error}</C>

  return (
    <div className="overflow-y-auto h-full">
      {sorted.length === 0 && <C className="text-muted-foreground">No activity</C>}
      <div className="divide-y">
        {sorted.map((r) => {
          const actor = String(r[actorField] || 'system')
          const time = new Date(r[timeField])
          const colour = colorField && r[colorField] ? `hsl(${hash(String(r[colorField])) % 360} 60% 55%)` : 'hsl(var(--primary))'
          return (
            <div
              key={r.id || `${actor}-${time.getTime()}`}
              role="button"
              onClick={() => onNavigate?.('form', r.id)}
              className="flex gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
            >
              <div className="w-1 rounded-full shrink-0" style={{ background: colour }} />
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="text-[10px]">
                  {iconField && r[iconField] ? r[iconField] : actor.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium truncate">{r[titleField] || actor}</span>
                  <span className="text-[11px] text-muted-foreground shrink-0 ms-auto whitespace-nowrap">{relative(time)}</span>
                </div>
                {descField && r[descField] && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{r[descField]}</p>
                )}
                <div className="text-[10px] text-muted-foreground">by {actor}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function C({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center justify-center h-32 text-sm ${className || ''}`}>{children}</div>
}
function hash(s: string): number { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h) }
function relative(d: Date): string {
  const diff = Date.now() - d.getTime()
  const sec = Math.round(diff / 1000)
  if (sec < 60) return 'just now'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.round(hr / 24)
  if (day < 30) return `${day}d ago`
  return d.toLocaleDateString()
}
