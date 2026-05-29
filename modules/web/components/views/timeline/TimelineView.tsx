import React, { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { useViewData } from '../shared/useViewData'
import { cn } from '@/lib/utils'

/**
 * TimelineView — horizontal date scrubber. Each row becomes a coloured
 * bar positioned by its start/end (or a dot when no end). Groups by
 * `definition.groupField` so rows stack per assignee/project/category.
 *
 * Compact alternative to Gantt: no dependencies, no progress bars, no
 * collapsible parent chain — just "what's happening when".
 */
interface Props { definition: any; token: string; onNavigate?: (target: 'list' | 'form', id?: string) => void }

export const TimelineView: React.FC<Props> = ({ definition, token, onNavigate }) => {
  const { rows, isLoading, error } = useViewData(definition, token)

  const startField = definition?.startField || 'startDate'
  const endField = definition?.endField || startField
  const titleField = definition?.titleField || 'name'
  const groupField = definition?.groupField
  const colorField = definition?.colorField

  const bands = useMemo(() => {
    if (rows.length === 0) return { rows: [], min: new Date(), max: new Date() }
    let min = Infinity, max = -Infinity
    const byGroup = new Map<string, any[]>()
    for (const r of rows) {
      const s = new Date(r[startField]).getTime()
      const e = new Date(r[endField] || r[startField]).getTime()
      if (!Number.isFinite(s)) continue
      min = Math.min(min, s)
      max = Math.max(max, e || s)
      const g = groupField ? (r[groupField] || '—') : 'All'
      if (!byGroup.has(g)) byGroup.set(g, [])
      byGroup.get(g)!.push(r)
    }
    const minD = new Date(Number.isFinite(min) ? min : Date.now())
    const maxD = new Date(Number.isFinite(max) ? max : Date.now())
    return { rows: Array.from(byGroup.entries()), min: minD, max: maxD }
  }, [rows, startField, endField, groupField])

  if (isLoading) return <Centered><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</Centered>
  if (error) return <Centered className="text-destructive">{error}</Centered>
  if (rows.length === 0) return <Centered className="text-muted-foreground">No items to plot</Centered>

  const spanMs = Math.max(bands.max.getTime() - bands.min.getTime(), 86400000)
  const pos = (t: number) => ((t - bands.min.getTime()) / spanMs) * 100

  return (
    <div className="flex flex-col h-full">
      <div className="border-b px-3 py-1.5 text-[11px] text-muted-foreground flex justify-between font-mono">
        <span>{bands.min.toLocaleDateString()}</span>
        <span>{bands.max.toLocaleDateString()}</span>
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {bands.rows.map(([group, items]) => (
          <div key={group}>
            <div className="text-xs font-medium text-muted-foreground mb-1">{group}</div>
            <div className="relative h-8 bg-muted/30 rounded">
              {items.map((r) => {
                const s = new Date(r[startField]).getTime()
                const e = new Date(r[endField] || r[startField]).getTime()
                const left = pos(s)
                const width = Math.max(2, pos(Math.max(e, s + 86400000 / 4)) - left)
                const color = colorField && r[colorField]
                  ? `hsl(${hash(String(r[colorField])) % 360} 60% 55%)`
                  : 'hsl(var(--primary))'
                return (
                  <div
                    key={r.id || `${group}-${r[titleField]}`}
                    role="button"
                    onClick={() => onNavigate?.('form', r.id)}
                    className="absolute top-1 bottom-1 rounded px-1.5 text-[10px] text-white truncate cursor-pointer hover:brightness-110"
                    style={{ left: `${left}%`, width: `${width}%`, background: color }}
                    title={`${r[titleField]} (${new Date(s).toLocaleDateString()} – ${new Date(e).toLocaleDateString()})`}
                  >
                    {r[titleField]}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Centered({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex items-center justify-center h-32 text-sm', className)}>{children}</div>
}
function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0
  return Math.abs(h)
}
