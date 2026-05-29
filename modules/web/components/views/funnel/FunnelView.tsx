import React, { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { useViewData } from '../shared/useViewData'
import { cn } from '@/lib/utils'

/**
 * FunnelView — conversion stages as a top-down funnel.
 *
 *   definition.stageField   — enum field used to bucket rows
 *   definition.valueField   — numeric field summed per stage (default = count)
 *   definition.stagesOrder  — explicit stage order (otherwise enum order)
 *
 * Each bar's width reflects the value relative to the top of the funnel.
 * Drop-off % is shown between adjacent stages.
 */
interface Props { definition: any; token: string }

const PALETTE = ['#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#eab308', '#f97316', '#ef4444']

export const FunnelView: React.FC<Props> = ({ definition, token }) => {
  const { rows, isLoading, error } = useViewData(definition, token)

  const stageField = definition?.stageField || 'state'
  const valueField = definition?.valueField
  const stagesOrder: string[] = definition?.stagesOrder || []

  const data = useMemo(() => {
    const buckets = new Map<string, number>()
    for (const r of rows) {
      const stage = r?.[stageField]
      if (stage == null) continue
      const v = valueField ? Number(r[valueField] || 0) : 1
      buckets.set(String(stage), (buckets.get(String(stage)) || 0) + v)
    }
    let stages = stagesOrder.length > 0 ? stagesOrder : Array.from(buckets.keys())
    if (!stagesOrder.length) stages = stages.sort((a, b) => (buckets.get(b) || 0) - (buckets.get(a) || 0))
    const max = Math.max(1, ...Array.from(buckets.values()))
    return { stages, buckets, max }
  }, [rows, stageField, valueField, stagesOrder])

  if (isLoading) return <C><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</C>
  if (error) return <C className="text-destructive">{error}</C>
  if (data.stages.length === 0) return <C className="text-muted-foreground">No stages to plot</C>

  return (
    <div className="p-6 space-y-2 overflow-auto">
      {data.stages.map((stage, i) => {
        const v = data.buckets.get(stage) || 0
        const widthPct = Math.max(8, (v / data.max) * 100)
        const colour = PALETTE[i % PALETTE.length]
        const prev = i > 0 ? (data.buckets.get(data.stages[i - 1]!) || 0) : null
        const drop = prev != null && prev > 0 ? ((1 - v / prev) * 100).toFixed(0) : null
        return (
          <div key={stage}>
            <div className="flex items-center gap-3">
              <div className="w-28 text-right text-sm font-medium">{stage}</div>
              <div className="flex-1 relative h-10">
                <div
                  className="absolute inset-y-0 left-1/2 -translate-x-1/2 rounded flex items-center justify-center text-white text-sm font-medium"
                  style={{ width: `${widthPct}%`, background: colour }}
                >
                  {v.toLocaleString()}
                </div>
              </div>
              <div className="w-12 text-xs text-muted-foreground text-end">{((v / data.max) * 100).toFixed(0)}%</div>
            </div>
            {drop != null && (
              <div className="ms-32 ps-3 text-[10px] text-muted-foreground">
                Drop-off: <span className={cn('font-medium', Number(drop) > 50 ? 'text-destructive' : Number(drop) > 20 ? 'text-amber-600' : 'text-foreground')}>{drop}%</span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
function C({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center justify-center h-32 text-sm ${className || ''}`}>{children}</div>
}
