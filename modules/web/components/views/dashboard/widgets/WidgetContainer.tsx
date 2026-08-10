import React, { useMemo } from 'react'
import { DomainEngine } from '@/lib/domain'
import type { Domain } from '@/lib/domain'
import type { DashboardWidgetDefinition } from '@/types/view.types'
import { MetricCard } from './MetricCard'
import { ChartWidget } from './ChartWidget'
import { ListWidget } from './ListWidget'
import { KpiWidget } from './KpiWidget'
import { GaugeWidget } from './GaugeWidget'
import { SparklineWidget } from './SparklineWidget'
import { TextWidget, DividerWidget, IframeWidget, CustomWidgetHost } from './StaticWidgets'

interface WidgetContainerProps {
  widget: DashboardWidgetDefinition
  globalDomain: Domain
  token: string
  refreshKey: number
}

/**
 * Switch by widget type and forward the merged domain. New widget kinds
 * plug in here — the editor + grid + persistence don't need to change
 * when a new type is added.
 */
export const WidgetContainer: React.FC<WidgetContainerProps> = ({
  widget, globalDomain, token, refreshKey,
}) => {
  const combinedDomain = useMemo((): Domain => {
    const gEmpty = DomainEngine.isEmpty(globalDomain)
    const wEmpty = !widget.domain || DomainEngine.isEmpty(widget.domain)

    if (gEmpty && wEmpty) return []
    if (gEmpty) return widget.domain!
    if (wEmpty) return globalDomain
    return DomainEngine.AND(widget.domain!, globalDomain) as any
  }, [widget.domain, globalDomain])

  switch (widget.type) {
    case 'metric':
      return <MetricCard widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
    case 'kpi':
      return <KpiWidget widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
    case 'gauge':
      return <GaugeWidget widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
    case 'sparkline':
      return <SparklineWidget widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
    case 'chart':
      return <ChartWidget widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
    case 'list':
      return <ListWidget widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
    case 'text':
      return <TextWidget widget={widget} />
    case 'divider':
      return <DividerWidget widget={widget} />
    case 'iframe':
      return <IframeWidget widget={widget} />
    case 'custom':
      return <CustomWidgetHost widget={widget} domain={combinedDomain} token={token} refreshKey={refreshKey} />
  }
}
