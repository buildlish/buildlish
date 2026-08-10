import React, { useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAggregateQuery } from '../hooks/useAggregateQuery'
import { formatValue } from '../utils/formatValue'
import type { SparklineWidget as SparklineWidgetDef } from '@/types/view.types'
import type { Domain } from '@/lib/domain'
import { useTranslation } from '@/lib/i18n'

interface Props {
  widget: SparklineWidgetDef
  domain: Domain
  token: string
  refreshKey: number
}

/**
 * SparklineWidget — tiny inline trend chart. SVG with no chart-lib so
 * it stays light at any resize. The widget shows the current value
 * prominently and the trend line below it; great for "Revenue this
 * week" or "Active users by day".
 */
export const SparklineWidget: React.FC<Props> = ({ widget, domain, token, refreshKey }) => {
  const { t } = useTranslation()
  const { data, loading } = useAggregateQuery({
    model: widget.model,
    measures: [widget.measure],
    groupBy: [widget.groupBy],
    domain,
    token,
    refreshKey,
    orderBy: widget.groupBy,
    limit: 60,
  })

  const measureKey = widget.measure.alias || `${widget.measure.fn}_${widget.measure.field}`
  const points = useMemo(() => (data?.rows || []).map(r => Number(r[measureKey] ?? 0)), [data, measureKey])
  const current = points.length > 0 ? points[points.length - 1]! : 0

  // Normalise points to a 0..100 viewBox-relative coordinate space. The
  // small `pad` keeps the line off the top/bottom edges.
  const path = useMemo(() => {
    if (points.length === 0) return ''
    const pad = 4
    const w = 100, h = 36
    const min = Math.min(...points)
    const max = Math.max(...points)
    const range = max - min || 1
    return points.map((v, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w
      const y = h - pad - ((v - min) / range) * (h - pad * 2)
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
    }).join(' ')
  }, [points])

  return (
    <Card className="h-full flex flex-col">
      <CardContent className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground truncate">
            {t(widget.title || widget.measure.label || widget.id)}
          </p>
          {loading ? (
            <Skeleton className="h-7 w-20 mt-1" />
          ) : widget.showCurrent !== false ? (
            <p className="text-2xl font-bold tabular-nums mt-1">
              {formatValue(current, widget.format || 'number')}
            </p>
          ) : null}
        </div>
        <div className="mt-2 flex-1 min-h-[40px]">
          {loading ? (
            <Skeleton className="h-full w-full" />
          ) : points.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t('base.kanban.no_items')}</p>
          ) : (
            <svg viewBox="0 0 100 36" preserveAspectRatio="none" className="h-full w-full">
              <path d={path} fill="none" stroke={widget.color || 'hsl(var(--primary))'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
