/**
 * Reporting System Type Definitions
 */

import type { DataSource } from './visual-types'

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
  /** For multi-model: data source key (e.g. 'orders', 'customers'). Defaults to primary model. */
  source?: string
}

export interface ReportFilter {
  field: string
  label: string
  type: FilterType
  options?: { value: string; label: string }[]
  defaultValue?: any
  required?: boolean
}

/** Cross-model join definition */
export interface JoinDefinition {
  /** DataSource key to join */
  source: string
  type: 'inner' | 'left' | 'right'
  /** Join condition: { left: 'primary.customerId', right: 'customers.id' } */
  on: { left: string; right: string }
}

export interface ReportDefinition {
  /** Primary model table name */
  model: string
  /** Additional data sources for multi-model reports */
  models?: DataSource[]
  /** Cross-model joins */
  joins?: JoinDefinition[]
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
