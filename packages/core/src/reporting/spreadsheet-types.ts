/**
 * Spreadsheet Report Template Types
 *
 * Cell-based grid templates with data binding, formulas, and Excel export.
 * Stored in ReportTemplate.definition when type='spreadsheet'.
 */

import type { DataSource } from './visual-types'

// ── Cell Style ──

export interface CellStyle {
  bold?: boolean
  italic?: boolean
  fontSize?: number
  fontColor?: string
  backgroundColor?: string
  textAlign?: 'left' | 'center' | 'right'
  /** Excel number format string, e.g. '#,##0.00', '0%', 'yyyy-mm-dd' */
  numberFormat?: string
  borderTop?: BorderDef
  borderBottom?: BorderDef
  borderLeft?: BorderDef
  borderRight?: BorderDef
  wrapText?: boolean
}

export interface BorderDef {
  style: 'thin' | 'medium' | 'thick' | 'dashed'
  color?: string
}

// ── Conditional Formatting ──

export interface ConditionalFormat {
  condition: {
    operator: '>' | '<' | '=' | '>=' | '<=' | '!=' | 'between' | 'contains'
    value: any
    /** Second value for 'between' operator */
    value2?: any
  }
  style: CellStyle
}

// ── Cell Definition ──

export interface SheetCellDef {
  /** Column letter: A, B, C, ... AA, AB, etc. */
  col: string

  // Content — one of these
  /** Static value */
  value?: string | number | boolean
  /** Data binding: 'record.name', 'orders.totalAmount' */
  binding?: string
  /** Excel formula: '=SUM(C2:C100)' */
  formula?: string

  // Formatting
  format?: 'string' | 'number' | 'currency' | 'date' | 'percent' | 'boolean'
  style?: CellStyle

  // Conditional formatting rules
  conditionalFormats?: ConditionalFormat[]

  // Cell merging
  colspan?: number
  rowspan?: number
}

// ── Row Definition ──

export interface SheetRowDef {
  /** 1-based row number */
  row: number
  cells: SheetCellDef[]
  /** Row height in Excel units */
  height?: number
  /** Mark as header row (bold, bottom border) */
  isHeader?: boolean
  /** Repeat this row for each item in the data source. e.g. 'lines' */
  repeatSource?: string
}

// ── Sheet Definition ──

export interface SheetDefinition {
  name: string
  rows: SheetRowDef[]
  /** Column widths in Excel character units. e.g. { A: 20, B: 30 } */
  columnWidths?: Record<string, number>
  /** Number of frozen header rows */
  frozenRows?: number
  /** Number of frozen left columns */
  frozenColumns?: number
  /** Print settings */
  orientation?: 'portrait' | 'landscape'
  paperSize?: string
  printArea?: string
}

// ── Template Definition ──

/** Stored in ReportTemplate.definition when type='spreadsheet' */
export interface SpreadsheetTemplateDefinition {
  type: 'spreadsheet'
  /** Multi-model data sources */
  dataSources: DataSource[]
  /** Relation resolution map */
  context?: Record<string, string>
  /** Currency field on primary record */
  currency?: { field: string }
  /** Sheet definitions */
  sheets: SheetDefinition[]
  /** Named ranges for formula references. e.g. { total_amount: 'B10' } */
  namedRanges?: Record<string, string>
}
