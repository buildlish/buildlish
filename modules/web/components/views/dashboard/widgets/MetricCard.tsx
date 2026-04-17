import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAggregateQuery } from '../hooks/useAggregateQuery'
import { formatValue } from '../utils/formatValue'
import type { MetricWidget } from '@/types/view.types'
import type { Domain } from '@/lib/domain'
import { useTranslation } from '@/lib/i18n'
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

interface MetricCardProps {
  widget: MetricWidget
  domain: Domain
  token: string
  refreshKey: number
}

export const MetricCard: React.FC<MetricCardProps> = ({ widget, domain, token, refreshKey }) => {
  const { data, loading } = useAggregateQuery({
    model: widget.model,
    measures: [widget.measure],
    domain,
    token,
    refreshKey,
  })

  const { t } = useTranslation()
  const measureKey = widget.measure.alias || `${widget.measure.fn}_${widget.measure.field}`
  const value = data?.rows?.[0]?.[measureKey] ?? 0
  const Icon = widget.icon ? ICON_MAP[widget.icon] : null

  return (
    <Card className="h-full flex flex-col justify-center">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted-foreground truncate">
              {t(widget.title || widget.measure.label || widget.id)}
            </p>
            {loading ? (
              <Skeleton className="h-9 w-24 mt-1" />
            ) : (
              <p className="text-3xl font-bold tabular-nums mt-1">
                {formatValue(value, widget.format || 'number')}
              </p>
            )}
          </div>
          {Icon && (
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 ms-4">
              <Icon className="h-6 w-6 text-primary" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
