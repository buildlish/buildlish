import React, { useState, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import { useAggregateQuery } from '../dashboard/hooks/useAggregateQuery'
import { getChartColor } from '../dashboard/utils/chartColors'
import { BarChart3 } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

interface GraphViewProps {
  definition: any
  token: string
}

type ChartType = 'bar' | 'line' | 'pie' | 'area' | 'donut' | 'horizontal_bar'

const NUMERIC_TYPES = new Set(['integer', 'number', 'decimal', 'numeric', 'float', 'double', 'money'])
const GROUPABLE_TYPES = new Set(['string', 'selection', 'enum', 'many2one', 'boolean', 'date'])
const AGG_FNS = ['count', 'sum', 'avg', 'min', 'max'] as const

const CHART_TYPES: { value: ChartType; label: string }[] = [
  { value: 'bar', label: 'Bar' },
  { value: 'horizontal_bar', label: 'Horizontal Bar' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
  { value: 'pie', label: 'Pie' },
  { value: 'donut', label: 'Donut' },
]

const SYSTEM_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by',
  'deleted_at', 'tenant_id', 'createdAt', 'updatedAt', 'createdBy',
  'updatedBy', 'deletedAt', 'tenantId', 'company_id', 'companyId',
])

export const GraphView: React.FC<GraphViewProps> = ({ definition, token }) => {
  const { t } = useTranslation()
  const fields: Record<string, any> = definition.fields || {}

  // Discover fields by type
  const numericFields = useMemo(() =>
    Object.entries(fields)
      .filter(([k, v]) => !SYSTEM_FIELDS.has(k) && NUMERIC_TYPES.has(v.type))
      .map(([k, v]) => ({ key: k, label: v.string || k })),
    [fields]
  )

  const groupableFields = useMemo(() =>
    Object.entries(fields)
      .filter(([k, v]) => !SYSTEM_FIELDS.has(k) && GROUPABLE_TYPES.has(v.type))
      .map(([k, v]) => ({ key: k, label: v.string || k })),
    [fields]
  )

  // Initialize from definition or auto-detect.
  // `definition.groupBy` is documented as `string[]`, but view authors
  // routinely pass a bare string ('journalDate'). Indexing `[0]` on a
  // string yields the *first character* ('j'), which then hits the
  // aggregate endpoint as an unknown field. Normalize both shapes.
  const defaultChartType: ChartType = definition.chartType || 'bar'
  const rawGroupBy = (definition as any).groupBy
  const normalizedGroupBy: string =
    Array.isArray(rawGroupBy)
      ? rawGroupBy[0] ?? ''
      : typeof rawGroupBy === 'string'
        ? rawGroupBy
        : ''
  const defaultGroupBy = normalizedGroupBy || groupableFields[0]?.key || ''
  const defaultMeasureField = definition.measure?.field || numericFields[0]?.key || ''
  const defaultMeasureFn = definition.measure?.fn || (defaultMeasureField ? 'sum' : 'count')

  const [chartType, setChartType] = useState<ChartType>(defaultChartType)
  const [groupByField, setGroupByField] = useState(defaultGroupBy)
  const [measureField, setMeasureField] = useState(defaultMeasureField)
  const [measureFn, setMeasureFn] = useState<string>(defaultMeasureFn)

  // Build measure
  const measure = useMemo(() => {
    if (measureFn === 'count') {
      return { field: 'id', fn: 'count' as const, alias: 'count_id' }
    }
    return { field: measureField, fn: measureFn as any, alias: `${measureFn}_${measureField}` }
  }, [measureField, measureFn])

  const measureKey = measure.alias

  const { data, loading } = useAggregateQuery({
    model: definition.model,
    measures: [measure],
    groupBy: groupByField ? [groupByField] : [],
    token,
    limit: 50,
    orderBy: 'value_desc',
  })

  const chartData = useMemo(() => {
    if (!data?.rows) return []
    return data.rows.map((row, i) => ({
      name: String(row[groupByField] ?? 'Unknown'),
      value: Number(row[measureKey] ?? 0),
      fill: getChartColor(i),
    }))
  }, [data, groupByField, measureKey])

  const chartConfig: ChartConfig = useMemo(() => {
    const config: ChartConfig = {
      value: { label: measure.alias, color: getChartColor(0) },
    }
    for (const item of chartData) {
      config[item.name] = { label: item.name, color: item.fill }
    }
    return config
  }, [chartData, measure.alias])

  const isPie = chartType === 'pie' || chartType === 'donut'

  // No groupable or numeric fields
  if (groupableFields.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <BarChart3 className="h-12 w-12 mb-4 opacity-40" />
        <p className="text-lg font-medium">No chartable fields</p>
        <p className="text-sm mt-1">This model needs string/selection fields for grouping.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={chartType} onValueChange={(v) => setChartType(v as ChartType)}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Chart type" />
          </SelectTrigger>
          <SelectContent>
            {CHART_TYPES.map(ct => (
              <SelectItem key={ct.value} value={ct.value}>{ct.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={measureFn} onValueChange={setMeasureFn}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Function" />
          </SelectTrigger>
          <SelectContent>
            {AGG_FNS.map(fn => (
              <SelectItem key={fn} value={fn}>{fn.toUpperCase()}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {measureFn !== 'count' && numericFields.length > 0 && (
          <Select value={measureField} onValueChange={setMeasureField}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Measure field" />
            </SelectTrigger>
            <SelectContent>
              {numericFields.map(f => (
                <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={groupByField} onValueChange={setGroupByField}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Group by" />
          </SelectTrigger>
          <SelectContent>
            {groupableFields.map(f => (
              <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Chart */}
      <Card className="min-h-[400px]">
        <CardContent className="p-6 h-[400px]">
          {loading ? (
            <Skeleton className="h-full w-full rounded-md" />
          ) : chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
              {t('base.view.no_records')}
            </div>
          ) : (
            <ChartContainer config={chartConfig} className="h-full w-full aspect-auto">
              {renderChart(chartType, chartData)}
            </ChartContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function renderChart(chartType: ChartType, data: any[]) {
  const showLegend = chartType === 'pie' || chartType === 'donut'

  switch (chartType) {
    case 'bar':
      return (
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {data.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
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
            {data.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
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
            innerRadius={chartType === 'donut' ? '50%' : 0}
            outerRadius="80%"
            paddingAngle={2}
          >
            {data.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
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
