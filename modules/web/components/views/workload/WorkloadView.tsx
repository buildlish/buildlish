import React, { useMemo } from 'react'
import { Loader2 } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useViewData } from '../shared/useViewData'
import { cn } from '@/lib/utils'

/**
 * WorkloadView — capacity bars per assignee.
 *
 *   assigneeField — FK / name to group rows by
 *   loadField     — numeric (estimated hours / story points / etc.)
 *   capacityField — numeric capacity per assignee (optional; computed from data)
 *   capacity      — fallback constant when no per-assignee capacity
 *
 * Useful for sprint planning, technician dispatch, agent queues.
 */
interface Props { definition: any; token: string }

export const WorkloadView: React.FC<Props> = ({ definition, token }) => {
  const { rows, isLoading, error } = useViewData(definition, token)
  const assigneeField = definition?.assigneeField || 'assigneeId'
  const loadField = definition?.loadField || 'estimatedHours'
  const capacity = Number(definition?.capacity || 40)

  const buckets = useMemo(() => {
    const map = new Map<string, { items: any[]; total: number }>()
    for (const r of rows) {
      const a = String(r[assigneeField] || 'Unassigned')
      const v = Number(r[loadField] || 0)
      if (!map.has(a)) map.set(a, { items: [], total: 0 })
      const b = map.get(a)!
      b.items.push(r)
      b.total += v
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total)
  }, [rows, assigneeField, loadField])

  if (isLoading) return <C><Loader2 className="h-4 w-4 animate-spin me-2" />Loading…</C>
  if (error) return <C className="text-destructive">{error}</C>
  if (buckets.length === 0) return <C className="text-muted-foreground">No work to plan</C>

  return (
    <div className="p-4 space-y-3 overflow-auto">
      {buckets.map(([assignee, b]) => {
        const pct = Math.min(100, (b.total / capacity) * 100)
        const overload = b.total > capacity
        return (
          <div key={assignee} className="space-y-1">
            <div className="flex items-center gap-3">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="text-[10px]">{assignee.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium truncate">{assignee}</span>
                  <Badge variant={overload ? 'destructive' : pct > 80 ? 'default' : 'secondary'} className="text-[10px]">
                    {b.total.toFixed(1)} / {capacity}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground ms-auto">{b.items.length} items</span>
                </div>
                <Progress value={Math.min(100, pct)} className={cn('h-2 mt-1', overload && '[&>div]:bg-destructive')} />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
function C({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center justify-center h-32 text-sm ${className || ''}`}>{children}</div>
}
