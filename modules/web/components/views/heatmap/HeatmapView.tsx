import React, { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { useViewData } from '../shared/useViewData'
import { cn } from '@/lib/utils'

/**
 * HeatmapView — GitHub-contributions-style calendar.
 *   `definition.dateField`  — datetime field driving cell position
 *   `definition.valueField` — numeric field (optional; default = row count)
 *   `definition.weeks`      — how many weeks back to show (default 53)
 */
interface Props { definition: any; token: string }

const LEVELS = 5
const COLOURS = ['bg-muted/30', 'bg-emerald-200', 'bg-emerald-400', 'bg-emerald-600', 'bg-emerald-800']
const DOW_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', '']

export const HeatmapView: React.FC<Props> = ({ definition, token }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  const dateField = definition?.dateField || 'createdAt'
  const valueField = definition?.valueField
  const weeks = definition?.weeks || 53

  const grid = useMemo(() => {
    const buckets = new Map<string, number>()
    for (const r of rows) {
      const d = r?.[dateField]
      if (!d) continue
      const key = new Date(d).toISOString().slice(0, 10)
      const v = valueField ? Number(r[valueField] || 0) : 1
      buckets.set(key, (buckets.get(key) || 0) + v)
    }
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const days: Array<{ date: Date; key: string; value: number }> = []
    const end = new Date(today)
    end.setDate(end.getDate() - end.getDay())                       // align to Sunday
    const start = new Date(end)
    start.setDate(start.getDate() - weeks * 7 + 1)
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10)
      days.push({ date: new Date(d), key, value: buckets.get(key) || 0 })
    }
    const max = Math.max(1, ...days.map((d) => d.value))
    return { days, max }
  }, [rows, dateField, valueField, weeks])

  if (isLoading) return <Centered><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</Centered>
  if (error) return <Centered className="text-destructive">{error}</Centered>

  const level = (v: number) => v === 0 ? 0 : Math.min(LEVELS - 1, 1 + Math.floor((v / grid.max) * (LEVELS - 1)))

  return (
    <div className="p-4 overflow-auto">
      <div className="flex gap-1">
        <div className="flex flex-col gap-1 mt-3 text-[10px] text-muted-foreground">
          {DOW_LABELS.map((l, i) => <div key={i} className="h-3">{l}</div>)}
        </div>
        <div className="grid grid-flow-col gap-1 grid-rows-7">
          {grid.days.map((d) => (
            <div
              key={d.key}
              title={`${d.date.toDateString()} — ${d.value}`}
              className={cn('h-3 w-3 rounded-sm', COLOURS[level(d.value)])}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1 mt-3 text-[10px] text-muted-foreground">
        Less
        {COLOURS.map((c, i) => <div key={i} className={cn('h-3 w-3 rounded-sm', c)} />)}
        More
        <span className="ms-auto">Total: {grid.days.reduce((s, d) => s + d.value, 0)} · Peak: {grid.max}</span>
      </div>
    </div>
  )
}

function Centered({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex items-center justify-center h-32 text-sm', className)}>{children}</div>
}
