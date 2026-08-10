import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAggregateQuery } from '../hooks/useAggregateQuery'
import { formatValue } from '../utils/formatValue'
import type { GaugeWidget as GaugeWidgetDef } from '@/types/view.types'
import type { Domain } from '@/lib/domain'
import { useTranslation } from '@/lib/i18n'

interface Props {
  widget: GaugeWidgetDef
  domain: Domain
  token: string
  refreshKey: number
}

/**
 * GaugeWidget — semicircular progress indicator. Renders a single
 * measure as a percentage of `max` with thresholds that swap the arc
 * colour. SVG is intentional — no chart-lib dep, no resize jitter, and
 * the arc maths is small enough to keep inline.
 */
export const GaugeWidget: React.FC<Props> = ({ widget, domain, token, refreshKey }) => {
  const { t } = useTranslation()
  const { data, loading } = useAggregateQuery({
    model: widget.model,
    measures: [widget.measure],
    domain,
    token,
    refreshKey,
  })

  const measureKey = widget.measure.alias || `${widget.measure.fn}_${widget.measure.field}`
  const value: number = Number(data?.rows?.[0]?.[measureKey] ?? 0)
  const min = widget.min ?? 0
  const max = widget.max
  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0
  const percent = Math.round(ratio * 100)

  // Pick the arc colour from thresholds (highest threshold ≤ value wins),
  // falling back to the widget colour or the theme primary.
  const arcColor = (() => {
    if (!widget.thresholds || widget.thresholds.length === 0) {
      return widget.color || 'hsl(var(--primary))'
    }
    const sorted = [...widget.thresholds].sort((a, b) => a.value - b.value)
    let chosen = sorted[0]!.color
    for (const t of sorted) if (value >= t.value) chosen = t.color
    return chosen
  })()

  // Semi-circle arc geometry. The viewBox keeps the gauge crisp at any
  // grid size — react-grid-layout resizes the container, the SVG
  // scales itself with `preserveAspectRatio="xMidYMid meet"`.
  const r = 70
  const c = Math.PI * r            // circumference of a half-circle
  const dash = c * ratio

  return (
    <Card className="h-full flex flex-col">
      <CardContent className="p-4 flex-1 flex flex-col">
        <p className="text-sm font-medium text-muted-foreground truncate">
          {t(widget.title || widget.measure.label || widget.id)}
        </p>
        <div className="flex-1 min-h-0 flex items-center justify-center">
          {loading ? (
            <Skeleton className="h-24 w-40" />
          ) : (
            <svg viewBox="0 0 200 120" className="w-full max-w-[260px]">
              <path
                d={`M 30 100 A ${r} ${r} 0 0 1 170 100`}
                fill="none"
                stroke="hsl(var(--muted))"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d={`M 30 100 A ${r} ${r} 0 0 1 170 100`}
                fill="none"
                stroke={arcColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={`${dash} ${c}`}
                style={{ transition: 'stroke-dasharray 400ms ease-out' }}
              />
              <text
                x="100"
                y="92"
                textAnchor="middle"
                className="fill-foreground"
                style={{ fontSize: '28px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
              >
                {formatValue(value, widget.format || 'number')}
              </text>
              <text
                x="100"
                y="112"
                textAnchor="middle"
                className="fill-muted-foreground"
                style={{ fontSize: '11px' }}
              >
                {percent}% / {formatValue(max, widget.format || 'number')}
              </text>
            </svg>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
