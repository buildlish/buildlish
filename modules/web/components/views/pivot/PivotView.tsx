import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Download, Table2 } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { useModelSearch } from '@/hooks/useModelQuery'

interface PivotViewProps { definition: any; token: string }
type AggregateFn = 'count' | 'sum' | 'avg' | 'min' | 'max'
interface Accumulator { sum: number; count: number; min: number; max: number }

const GROUPABLE_TYPES = new Set(['string', 'char', 'selection', 'enum', 'many2one', 'boolean'])
const NUMERIC_TYPES = new Set(['integer', 'float', 'decimal', 'monetary', 'number'])

function emptyAcc(): Accumulator { return { sum: 0, count: 0, min: Infinity, max: -Infinity } }

function accAdd(acc: Accumulator, v: number) {
  acc.sum += v; acc.count += 1
  if (v < acc.min) acc.min = v
  if (v > acc.max) acc.max = v
}

function accResolve(acc: Accumulator, fn: AggregateFn): number {
  switch (fn) {
    case 'count': return acc.count
    case 'sum':   return acc.sum
    case 'avg':   return acc.count > 0 ? acc.sum / acc.count : 0
    case 'min':   return acc.min === Infinity ? 0 : acc.min
    case 'max':   return acc.max === -Infinity ? 0 : acc.max
  }
}

function fmtVal(value: number, fn: AggregateFn): string {
  if (fn === 'count') return value.toLocaleString()
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function displayLabel(value: any, fieldDef: any, t: (k: string) => string): string {
  if (value === null || value === undefined || value === '') return t('base.pivot.unassigned')
  if (fieldDef?.selection) {
    const opt = fieldDef.selection.find((s: any[]) => s[0] === value)
    if (opt) return opt[1]
  }
  if (typeof value === 'object' && value !== null && value.name) return value.name
  if (typeof value === 'boolean') return value ? t('base.pivot.yes') : t('base.pivot.no')
  return String(value)
}

function extractKey(record: any, field: string): string {
  const raw = record[field]
  if (raw === null || raw === undefined || raw === '') return '__unassigned__'
  if (typeof raw === 'object' && raw !== null) return raw.id ?? raw.name ?? JSON.stringify(raw)
  return String(raw)
}

export const PivotView: React.FC<PivotViewProps> = ({ definition, token }) => {
  const { t } = useTranslation()

  // Fetch all records via react-query
  const { data: queryResult, isLoading: loading } = useModelSearch({
    model: definition.model,
    token,
    limit: 1000,
    enabled: !!definition.model,
  })
  const data = queryResult?.data || []

  // Build field catalogues
  const fields = useMemo(() => {
    if (!definition.fields) return []
    return Object.entries<any>(definition.fields).map(([name, def]) => ({
      name, label: def.string || name, type: def.type || 'string', def,
    }))
  }, [definition.fields])

  const groupableFields = useMemo(() => fields.filter(f => GROUPABLE_TYPES.has(f.type)), [fields])
  const numericFields = useMemo(() => fields.filter(f => NUMERIC_TYPES.has(f.type)), [fields])

  const measureFields = useMemo(() => {
    const items = numericFields.map(f => ({ name: f.name, label: f.label }))
    if (!items.find(f => f.name === 'id')) items.unshift({ name: 'id', label: t('base.gantt.record') })
    return items
  }, [numericFields])

  // Defaults from definition or auto-detect
  const defaultRowField = useMemo(() => {
    if (definition.rowGroupBy?.[0]) return definition.rowGroupBy[0]
    const sel = groupableFields.find(f => f.type === 'selection' || f.type === 'enum')
    return sel?.name || groupableFields[0]?.name || ''
  }, [definition.rowGroupBy, groupableFields])

  const defaultColField = useMemo(() => definition.colGroupBy?.[0] || '', [definition.colGroupBy])

  const defaultMeasure = useMemo(() => {
    if (definition.measures?.[0]) return definition.measures[0]
    return { field: 'id', fn: 'count' as AggregateFn, label: t('base.pivot.count') }
  }, [definition.measures])

  const [rowField, setRowField] = useState(defaultRowField)
  const [colField, setColField] = useState(defaultColField)
  const [measureField, setMeasureField] = useState(defaultMeasure.field)
  const [measureFn, setMeasureFn] = useState<AggregateFn>(defaultMeasure.fn)

  useEffect(() => { setRowField(defaultRowField) }, [defaultRowField])
  useEffect(() => { setColField(defaultColField) }, [defaultColField])
  useEffect(() => { setMeasureField(defaultMeasure.field); setMeasureFn(defaultMeasure.fn) }, [defaultMeasure])

  // Pivot computation
  const pivot = useMemo(() => {
    if (!data.length || !rowField) return null
    const rowDef = definition.fields?.[rowField]
    const colDef = colField ? definition.fields?.[colField] : null
    const has2D = !!colField

    const matrix = new Map<string, Map<string, Accumulator>>()
    const rowTotals = new Map<string, Accumulator>()
    const colTotals = new Map<string, Accumulator>()
    const grand: Accumulator = emptyAcc()
    const rowLabels = new Map<string, string>()
    const colLabels = new Map<string, string>()

    for (const rec of data) {
      const rk = extractKey(rec, rowField)
      const ck = has2D ? extractKey(rec, colField) : '__all__'
      if (!rowLabels.has(rk)) rowLabels.set(rk, displayLabel(rec[rowField], rowDef, t))
      if (has2D && !colLabels.has(ck)) colLabels.set(ck, displayLabel(rec[colField], colDef, t))

      const v = measureFn === 'count' ? 1 : (Number(rec[measureField]) || 0)

      if (!matrix.has(rk)) matrix.set(rk, new Map())
      const rm = matrix.get(rk)!
      if (!rm.has(ck)) rm.set(ck, emptyAcc())
      accAdd(rm.get(ck)!, v)

      if (!rowTotals.has(rk)) rowTotals.set(rk, emptyAcc())
      accAdd(rowTotals.get(rk)!, v)
      if (!colTotals.has(ck)) colTotals.set(ck, emptyAcc())
      accAdd(colTotals.get(ck)!, v)
      accAdd(grand, v)
    }

    const sortByLabel = (m: Map<string, string>) =>
      Array.from(m.keys()).sort((a, b) => (m.get(a) || '').localeCompare(m.get(b) || ''))

    return {
      matrix, rowTotals, colTotals, grand, has2D,
      rowKeys: sortByLabel(rowLabels),
      colKeys: has2D ? sortByLabel(colLabels) : [],
      rowLabels, colLabels,
    }
  }, [data, rowField, colField, measureField, measureFn, definition.fields])

  // CSV export
  const exportCSV = useCallback(() => {
    if (!pivot) return
    const { matrix, rowTotals, rowKeys, colKeys, rowLabels, colLabels, has2D, grand, colTotals } = pivot
    const rDef = definition.fields?.[rowField]
    const mLabel = measureFields.find(f => f.name === measureField)?.label || measureField
    const lines: string[] = []
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const val = (a: Accumulator) => fmtVal(accResolve(a, measureFn), measureFn)

    if (has2D) {
      lines.push([esc(rDef?.string || rowField), ...colKeys.map(ck => esc(colLabels.get(ck) || ck)), esc('Total')].join(','))
      for (const rk of rowKeys) {
        const rm = matrix.get(rk) || new Map()
        lines.push([esc(rowLabels.get(rk) || rk), ...colKeys.map(ck => val(rm.get(ck) || emptyAcc())), val(rowTotals.get(rk) || emptyAcc())].join(','))
      }
      lines.push([esc('Total'), ...colKeys.map(ck => val(colTotals.get(ck) || emptyAcc())), val(grand)].join(','))
    } else {
      lines.push([esc(rDef?.string || rowField), esc(mLabel)].join(','))
      for (const rk of rowKeys) lines.push([esc(rowLabels.get(rk) || rk), val(rowTotals.get(rk) || emptyAcc())].join(','))
      lines.push([esc('Total'), val(grand)].join(','))
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${definition.name || 'pivot'}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [pivot, rowField, measureField, measureFn, definition, measureFields])

  // Loading skeleton
  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="flex items-center gap-1.5">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-8 w-[140px]" />
            </div>
          ))}
        </div>
        <div className="rounded-lg border">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex gap-2 p-2 border-b last:border-0">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Empty / missing-field states
  if (!data.length || !rowField) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Table2 className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm text-muted-foreground">
            {!data.length
              ? t('base.msg.no_data')
              : t('base.pivot.no_groupable_fields')}
          </p>
        </CardContent>
      </Card>
    )
  }

  const rowFieldDef = definition.fields?.[rowField]
  const measureLabel = measureFields.find(f => f.name === measureField)?.label || measureField
  const rv = (a: Accumulator) => fmtVal(accResolve(a, measureFn), measureFn)

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        {([
          { label: t('base.pivot.rows'), key: 'rows', value: rowField, onChange: setRowField, options: groupableFields.map(f => ({ value: f.name, label: f.label })) },
          { label: t('base.pivot.columns'), key: 'columns', value: colField || '__none__', onChange: (v: string) => setColField(v === '__none__' ? '' : v),
            options: [{ value: '__none__', label: t('base.pivot.none') }, ...groupableFields.filter(f => f.name !== rowField).map(f => ({ value: f.name, label: f.label }))] },
          { label: t('base.pivot.measure'), key: 'measure', value: measureField, onChange: setMeasureField, options: measureFields.map(f => ({ value: f.name, label: f.label })) },
          { label: t('base.pivot.function'), key: 'function', value: measureFn, onChange: (v: string) => setMeasureFn(v as AggregateFn),
            options: [{ value: 'count', label: t('base.pivot.count') }, { value: 'sum', label: t('base.pivot.sum') }, { value: 'avg', label: t('base.pivot.average') }, { value: 'min', label: t('base.pivot.min') }, { value: 'max', label: t('base.pivot.max') }] },
        ] as const).map(sel => (
          <div key={sel.key} className="flex items-center gap-1.5">
            <Label className="text-xs text-muted-foreground">{sel.label}</Label>
            <Select value={sel.value} onValueChange={sel.onChange as (v: string) => void}>
              <SelectTrigger className={`${sel.key === 'function' ? 'w-[120px]' : 'w-[160px]'} h-8 text-xs`}>
                <SelectValue placeholder={t('base.pivot.none')} />
              </SelectTrigger>
              <SelectContent>
                {sel.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        ))}
        <div className="ms-auto">
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-1" /> {t('base.pivot.export_csv')}
          </Button>
        </div>
      </div>

      {/* Pivot Table */}
      {pivot && (
        <div className="rounded-lg border overflow-x-auto">
          <Table className="min-w-[400px]">
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[140px]">{rowFieldDef?.string || rowField}</TableHead>
                {pivot.has2D ? (
                  <>
                    {pivot.colKeys.map(ck => (
                      <TableHead key={ck} className="text-end min-w-[100px]">{pivot.colLabels.get(ck) || ck}</TableHead>
                    ))}
                    <TableHead className="text-end font-semibold min-w-[100px]">{t('base.pivot.total')}</TableHead>
                  </>
                ) : (
                  <TableHead className="text-end min-w-[100px]">{measureLabel}</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pivot.rowKeys.map(rk => {
                const rm = pivot.matrix.get(rk) || new Map()
                const rt = pivot.rowTotals.get(rk) || emptyAcc()
                return (
                  <TableRow key={rk}>
                    <TableCell className="font-medium">{pivot.rowLabels.get(rk) || rk}</TableCell>
                    {pivot.has2D ? (
                      <>
                        {pivot.colKeys.map(ck => {
                          const v = accResolve(rm.get(ck) || emptyAcc(), measureFn)
                          return <TableCell key={ck} className="text-end tabular-nums">{v !== 0 ? fmtVal(v, measureFn) : '-'}</TableCell>
                        })}
                        <TableCell className="text-end tabular-nums font-semibold">{rv(rt)}</TableCell>
                      </>
                    ) : (
                      <TableCell className="text-end tabular-nums">{rv(rt)}</TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
            <TableFooter>
              <TableRow className="bg-muted/50 font-semibold">
                <TableCell>{t('base.pivot.total')}</TableCell>
                {pivot.has2D ? (
                  <>
                    {pivot.colKeys.map(ck => (
                      <TableCell key={ck} className="text-end tabular-nums">{rv(pivot.colTotals.get(ck) || emptyAcc())}</TableCell>
                    ))}
                    <TableCell className="text-end tabular-nums font-bold">{rv(pivot.grand)}</TableCell>
                  </>
                ) : (
                  <TableCell className="text-end tabular-nums font-bold">{rv(pivot.grand)}</TableCell>
                )}
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      )}
    </div>
  )
}
