import React, { useMemo } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
} from 'recharts'
import { useAggregateQuery } from '../hooks/useAggregateQuery'
import { getChartColor } from '../utils/chartColors'
import type { ChartWidget as ChartWidgetType } from '@/types/view.types'
import type { Domain } from '@/lib/domain'

interface ChartWidgetProps {
  widget: ChartWidgetType
  domain: Domain
  token: string
  refreshKey: number
}

export const ChartWidget: React.FC<ChartWidgetProps> = ({ widget, domain, token, refreshKey }) => {
  const { t } = useTranslation()
  const { data, loading } = useAggregateQuery({
    model: widget.model,
    measures: [widget.measure],
    groupBy: [widget.groupBy],
    domain,
    limit: widget.limit || 10,
    orderBy: widget.orderBy || 'value_desc',
    token,
    refreshKey,
  })

  const measureKey = widget.measure.alias || `${widget.measure.fn}_${widget.measure.field}`

  const chartData = useMemo(() => {
    if (!data?.rows) return []
    return data.rows.map((row, i) => ({
      name: String(row[widget.groupBy] ?? 'Unknown'),
      value: Number(row[measureKey] ?? 0),
      fill: getChartColor(i),
    }))
  }, [data, widget.groupBy, measureKey])

  const chartConfig: ChartConfig = useMemo(() => {
    const config: ChartConfig = {
      value: { label: widget.measure.label || widget.title || 'Value', color: getChartColor(0) },
    }
    for (const item of chartData) {
      config[item.name] = { label: item.name, color: item.fill }
    }
    return config
  }, [chartData, widget.measure.label, widget.title])

  const isPie = widget.chartType === 'pie' || widget.chartType === 'donut'
  const showLegend = widget.showLegend ?? isPie

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{t(widget.title || widget.id)}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 pb-4">
        {loading ? (
          <Skeleton className="h-full w-full rounded-md" />
        ) : chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
            No data
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-full w-full aspect-auto">
            {renderChart(widget, chartData, showLegend)}
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

function renderChart(
  widget: ChartWidgetType,
  data: any[],
  showLegend: boolean
) {
  switch (widget.chartType) {
    case 'bar':
      return (
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      )

    case 'horizontal_bar':
      return (
        <BarChart data={data} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} fontSize={12} width={100} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      )

    case 'line':
      return (
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Line type="monotone" dataKey="value" stroke={getChartColor(0)} strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      )

    case 'area':
      return (
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Area type="monotone" dataKey="value" stroke={getChartColor(0)} fill={getChartColor(0)} fillOpacity={0.2} />
        </AreaChart>
      )

    case 'pie':
    case 'donut':
      return (
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={widget.chartType === 'donut' ? '50%' : 0}
            outerRadius="80%"
            paddingAngle={2}
          >
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Pie>
          <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
          {showLegend && <ChartLegend content={<ChartLegendContent nameKey="name" />} />}
        </PieChart>
      )

    default:
      return (
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" fill={getChartColor(0)} radius={[4, 4, 0, 0]} />
        </BarChart>
      )
  }
}
