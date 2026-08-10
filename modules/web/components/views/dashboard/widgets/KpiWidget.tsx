import React, { useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAggregateQuery } from '../hooks/useAggregateQuery'
import { formatValue } from '../utils/formatValue'
import type { KpiWidget as KpiWidgetDef } from '@/types/view.types'
import type { Domain } from '@/lib/domain'
import { useTranslation } from '@/lib/i18n'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  DollarSign, ShoppingCart, Users, TrendingUp, FileText, Trophy,
  Percent, Package, BarChart3, Activity, Target, Clock, Star,
  Heart, Zap, Globe, Mail, Phone, Building, Briefcase,
} from 'lucide-react'

const ICON_MAP: Record<string, React.ComponentType<any>> = {
  DollarSign, ShoppingCart, Users, TrendingUp, FileText, Trophy,
  Percent, Package, BarChart3, Activity, Target, Clock, Star,
  Heart, Zap, Globe, Mail, Phone, Building, Briefcase,
}

interface Props {
  widget: KpiWidgetDef
  domain: Domain
  token: string
  refreshKey: number
}

/**
 * KpiWidget — Metric + trend.
 *
 * Runs two queries:
 *   1. current period (the widget domain as-is)
 *   2. prior period   (same domain with the `comparison.field` shifted
 *      back by one `comparison.period` window)
 *
 * Delta is computed and rendered as ▲ / ▼ / — with a percentage. If no
 * `comparison` is set the widget renders like a plain MetricCard.
 *
 * Optional `target` draws a thin progress line under the value showing
 * how close the current number is to the target.
 */
export const KpiWidget: React.FC<Props> = ({ widget, domain, token, refreshKey }) => {
  const { t } = useTranslation()

  const { priorDomain, hasComparison } = useMemo(() => {
    if (!widget.comparison?.field) return { priorDomain: null, hasComparison: false }
    const period = widget.comparison.period || 'month'
    const now = new Date()
    const start = new Date(now)
    const end = new Date(now)
    switch (period) {
      case 'day':
        start.setDate(start.getDate() - 2); end.setDate(end.getDate() - 1); break
      case 'week':
        start.setDate(start.getDate() - 14); end.setDate(end.getDate() - 7); break
      case 'month':
        start.setMonth(start.getMonth() - 2); end.setMonth(end.getMonth() - 1); break
      case 'quarter':
        start.setMonth(start.getMonth() - 6); end.setMonth(end.getMonth() - 3); break
      case 'year':
        start.setFullYear(start.getFullYear() - 2); end.setFullYear(end.getFullYear() - 1); break
    }
    const dom = [
      [widget.comparison.field, '>=', start.toISOString()],
      [widget.comparison.field, '<', end.toISOString()],
    ] as any
    return { priorDomain: dom, hasComparison: true }
  }, [widget.comparison?.field, widget.comparison?.period])

  const current = useAggregateQuery({
    model: widget.model,
    measures: [widget.measure],
    domain,
    token,
    refreshKey,
  })
  const prior = useAggregateQuery({
    model: widget.model,
    measures: [widget.measure],
    domain: priorDomain ?? domain,
    token,
    refreshKey: hasComparison ? refreshKey : -1, // skip when comparison disabled
  })

  const measureKey = widget.measure.alias || `${widget.measure.fn}_${widget.measure.field}`
  const currentValue: number = Number(current.data?.rows?.[0]?.[measureKey] ?? 0)
  const priorValue: number = Number(prior.data?.rows?.[0]?.[measureKey] ?? 0)
  const Icon = widget.icon ? ICON_MAP[widget.icon] : null

  // Delta direction + percentage. `Infinity` is squashed to 100% so the
  // pill stays readable when prior was zero.
  const delta = currentValue - priorValue
  const deltaPct = priorValue === 0
    ? (currentValue === 0 ? 0 : 100)
    : (delta / Math.abs(priorValue)) * 100
  const direction: 'up' | 'down' | 'flat' = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'

  const targetPercent = widget.target && widget.target > 0
    ? Math.min(100, (currentValue / widget.target) * 100)
    : null

  const loading = current.loading

  return (
    <Card className="h-full flex flex-col">
      <CardContent className="p-5 flex-1 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted-foreground truncate">
              {t(widget.title || widget.measure.label || widget.id)}
            </p>
            {loading ? (
              <Skeleton className="h-9 w-28 mt-2" />
            ) : (
              <p className="text-3xl font-bold tabular-nums mt-1.5">
                {formatValue(currentValue, widget.format || 'number')}
              </p>
            )}
          </div>
          {Icon && (
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <Icon className="h-5 w-5 text-primary" />
            </div>
          )}
        </div>

        {!loading && hasComparison && (
          <div className="flex items-center gap-2 mt-3">
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-medium',
                direction === 'up' && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                direction === 'down' && 'bg-red-500/10 text-red-600 dark:text-red-400',
                direction === 'flat' && 'bg-muted text-muted-foreground',
              )}
            >
              {direction === 'up' && <ArrowUp className="h-3 w-3" />}
              {direction === 'down' && <ArrowDown className="h-3 w-3" />}
              {direction === 'flat' && <Minus className="h-3 w-3" />}
              {deltaPct.toFixed(1)}%
            </span>
            <span className="text-xs text-muted-foreground">
              vs {formatValue(priorValue, widget.format || 'number')}
            </span>
          </div>
        )}

        {!loading && targetPercent !== null && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>{t('base.dashboard.target') || 'Target'}</span>
              <span>{formatValue(widget.target!, widget.format || 'number')}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${targetPercent}%` }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
