import React, { useState, useCallback } from 'react'
import { cn, modelToEndpoint } from '@/lib/utils'
import { formatField, type ColumnFormat } from '@/lib/formatters'
import { saveAs } from 'file-saver'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Play,
  Download,
  FileText,
  FileSpreadsheet,
  FileDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  ClipboardList,
} from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'

interface ReportColumn {
  field: string
  label: string
  width?: number
  format?: ColumnFormat
  aggregate?: 'sum' | 'avg' | 'count' | 'min' | 'max'
  hidden?: boolean
  currencyField?: string
}

interface ReportFilter {
  field: string
  label: string
  type: 'string' | 'number' | 'date' | 'boolean' | 'selection'
  options?: { value: string; label: string }[]
  defaultValue?: any
  required?: boolean
}

interface ReportDefinition {
  model: string
  columns: ReportColumn[]
  filters?: ReportFilter[]
  groupBy?: string[]
  orderBy?: Record<string, 'asc' | 'desc'>
  domain?: Record<string, any>
}

interface ReportResult {
  columns: ReportColumn[]
  rows: Record<string, any>[]
  totals: Record<string, any>
  metadata: {
    total: number
    executedAt: string
    filters: Record<string, any>
    title?: string
  }
}

interface ReportViewProps {
  definition: any
  token: string
}

export const ReportView: React.FC<ReportViewProps> = ({ definition, token }) => {
  const { t } = useTranslation()
  const [result, setResult] = useState<ReportResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [filterValues, setFilterValues] = useState<Record<string, any>>({})
  const [sortField, setSortField] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const modelEndpoint = modelToEndpoint(definition.model || '') || definition.id?.split('.')[0] || ''

  // Extract report definition from view definition
  const reportDef: ReportDefinition | null = definition.reportDefinition || definition.definition?.reportDefinition || null
  const filters: ReportFilter[] = reportDef?.filters || []

  // Initialize filter defaults
  React.useEffect(() => {
    const defaults: Record<string, any> = {}
    for (const f of filters) {
      if (f.defaultValue !== undefined) {
        defaults[f.field] = f.defaultValue
      }
    }
    if (Object.keys(defaults).length > 0) {
      setFilterValues(defaults)
    }
  }, [])

  const handleRun = useCallback(async () => {
    if (!reportDef) {
      toast.error(t('base.report.no_definition'))
      return
    }

    setLoading(true)
    try {
      const response = await fetch(
        `/api/v1/${modelEndpoint}/report/execute`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            definition: reportDef,
            filters: filterValues,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`Report execution failed: ${response.statusText}`)
      }

      const json = await response.json()
      setResult(json.data)
    } catch (error: any) {
      toast.error(error.message || t('base.report.exec_failed'))
    } finally {
      setLoading(false)
    }
  }, [reportDef, filterValues, modelEndpoint, token])

  const handleExport = useCallback(async (format: 'pdf' | 'xlsx' | 'csv') => {
    if (!reportDef) return

    setExporting(true)
    try {
      const response = await fetch(
        `/api/v1/${modelEndpoint}/report/export`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            definition: reportDef,
            filters: filterValues,
            format,
            options: { title: definition.name },
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`Export failed: ${response.statusText}`)
      }

      const blob = await response.blob()
      const ext = format === 'xlsx' ? 'xlsx' : format === 'csv' ? 'csv' : 'pdf'
      const filename = `${definition.name || 'report'}_${new Date().toISOString().split('T')[0]}.${ext}`
      saveAs(blob, filename)
      toast.success(t('base.report.export_success', { format: format.toUpperCase() }))
    } catch (error: any) {
      toast.error(error.message || t('base.msg.export_failed'))
    } finally {
      setExporting(false)
    }
  }, [reportDef, filterValues, modelEndpoint, token, definition.name])

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  const sortedRows = React.useMemo(() => {
    if (!result?.rows || !sortField) return result?.rows || []
    return [...result.rows].sort((a, b) => {
      const aVal = a[sortField]
      const bVal = b[sortField]
      if (aVal === bVal) return 0
      if (aVal === null || aVal === undefined) return 1
      if (bVal === null || bVal === undefined) return -1
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal))
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [result?.rows, sortField, sortDir])

  const renderFilterInput = (filter: ReportFilter) => {
    const value = filterValues[filter.field] ?? ''
    const onChange = (val: any) => setFilterValues(prev => ({ ...prev, [filter.field]: val }))

    switch (filter.type) {
      case 'selection':
        return (
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={filter.label} />
            </SelectTrigger>
            <SelectContent>
              {filter.options?.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      case 'date':
        return <Input type="date" value={value} onChange={e => onChange(e.target.value)} />
      case 'number':
        return <Input type="number" value={value} onChange={e => onChange(e.target.value ? Number(e.target.value) : '')} />
      case 'boolean':
        return (
          <Select value={value === '' ? '' : String(value)} onValueChange={v => onChange(v === '' ? '' : v === 'true')}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={filter.label} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">{t('base.action.all')}</SelectItem>
              <SelectItem value="true">{t('base.field.yes')}</SelectItem>
              <SelectItem value="false">{t('base.field.no')}</SelectItem>
            </SelectContent>
          </Select>
        )
      default:
        return <Input value={value} onChange={e => onChange(e.target.value)} placeholder={filter.label} />
    }
  }

  // Empty state — no report definition configured
  if (!reportDef) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium mb-2">{t('base.report.no_definition_title')}</h3>
          <p className="text-muted-foreground text-sm">
            {t('base.report.no_definition_desc')}
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      {filters.length > 0 && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filters.map(filter => (
                <div key={filter.field} className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {filter.label}
                    {filter.required && <span className="text-destructive ms-0.5">*</span>}
                  </Label>
                  {renderFilterInput(filter)}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button onClick={handleRun} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {t('base.action.run')}
          </Button>
          {result && (
            <Badge variant="secondary" className="text-xs">
              {result.metadata.total === 1 ? t('base.report.row_count', { count: '1' }) : t('base.report.rows_count', { count: String(result.metadata.total) })}
            </Badge>
          )}
        </div>

        {result && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={exporting}>
                {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {t('base.action.export')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleExport('pdf')}>
                <FileText className="h-4 w-4 me-2" /> {t('base.report.export_pdf')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('xlsx')}>
                <FileSpreadsheet className="h-4 w-4 me-2" /> {t('base.report.export_excel')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('csv')}>
                <FileDown className="h-4 w-4 me-2" /> {t('base.report.export_csv')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <Card>
          <CardContent className="pt-4">
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results Table */}
      {!loading && result && (
        <Card>
          <CardContent className="p-0">
            {result.rows.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-muted-foreground text-sm">{t('base.report.no_data')}</p>
              </div>
            ) : (
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {result.columns.filter(c => !c.hidden).map(col => (
                        <TableHead
                          key={col.field}
                          className="cursor-pointer select-none whitespace-nowrap"
                          onClick={() => handleSort(col.field)}
                          style={col.width ? { width: col.width } : undefined}
                        >
                          <div className="flex items-center gap-1">
                            {col.label}
                            {sortField === col.field ? (
                              sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-muted-foreground/50" />
                            )}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedRows.map((row, idx) => (
                      <TableRow key={idx}>
                        {result.columns.filter(c => !c.hidden).map(col => (
                          <TableCell
                            key={col.field}
                            className={cn(
                              'whitespace-nowrap',
                              (col.format === 'number' || col.format === 'currency' || col.format === 'percent') && 'text-end tabular-nums'
                            )}
                          >
                            {formatField(row[col.field], col.format)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}

                    {/* Totals Row */}
                    {Object.keys(result.totals).length > 0 && (
                      <TableRow className="bg-muted/50 font-semibold border-t-2">
                        {result.columns.filter(c => !c.hidden).map((col, i) => (
                          <TableCell
                            key={col.field}
                            className={cn(
                              'whitespace-nowrap',
                              (col.format === 'number' || col.format === 'currency' || col.format === 'percent') && 'text-end tabular-nums'
                            )}
                          >
                            {result.totals[col.field] !== undefined
                              ? formatField(result.totals[col.field], col.format)
                              : i === 0
                                ? t('base.report.total')
                                : ''
                            }
                          </TableCell>
                        ))}
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Empty state — hasn't run yet */}
      {!loading && !result && (
        <Card>
          <CardContent className="py-16 text-center">
            <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">{t('base.report.ready_title')}</h3>
            <p className="text-muted-foreground text-sm">
              {filters.length > 0
                ? t('base.report.ready_desc_filters')
                : t('base.report.ready_desc')}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
