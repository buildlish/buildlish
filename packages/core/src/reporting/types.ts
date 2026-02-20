/**
 * Reporting System Type Definitions
 */

export type AggregateFunction = 'sum' | 'avg' | 'count' | 'min' | 'max'

export type ExportFormat = 'pdf' | 'xlsx' | 'csv'

export type FilterType = 'string' | 'number' | 'date' | 'boolean' | 'selection'

export interface ReportColumn {
  field: string
  label: string
  width?: number
  format?: 'string' | 'number' | 'currency' | 'date' | 'datetime' | 'percent' | 'boolean'
  aggregate?: AggregateFunction
  hidden?: boolean
  currencyField?: string
}

export interface ReportFilter {
  field: string
  label: string
  type: FilterType
  options?: { value: string; label: string }[]
  defaultValue?: any
  required?: boolean
}

export interface ReportDefinition {
  model: string
  columns: ReportColumn[]
  filters?: ReportFilter[]
  groupBy?: string[]
  orderBy?: Record<string, 'asc' | 'desc'>
  domain?: Record<string, any>
}

export interface ReportResult {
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

export interface ReportRenderOptions {
  title?: string
  subtitle?: string
  orientation?: 'portrait' | 'landscape'
  paperSize?: { width: number; height: number }
  locale?: string
  currency?: string
  dateFormat?: string
}
