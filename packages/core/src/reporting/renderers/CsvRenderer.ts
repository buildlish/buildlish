import Papa from 'papaparse'
import type { ReportResult, ReportColumn } from '../types'

export class CsvRenderer {
  /**
   * Render a ReportResult into a CSV string using papaparse.
   */
  static async render(result: ReportResult): Promise<string> {
    const visibleColumns = result.columns.filter(c => !c.hidden)

    const rows = result.rows.map(row => {
      const csvRow: Record<string, any> = {}
      for (const col of visibleColumns) {
        csvRow[col.label] = this.formatCellValue(row[col.field], col)
      }
      return csvRow
    })

    // Append totals row if present
    const hasTotals = Object.keys(result.totals).length > 0
    if (hasTotals) {
      const totalsRow: Record<string, any> = {}
      for (const col of visibleColumns) {
        if (result.totals[col.field] !== undefined) {
          totalsRow[col.label] = result.totals[col.field]
        } else {
          totalsRow[col.label] = col === visibleColumns[0] ? 'Total' : ''
        }
      }
      rows.push(totalsRow)
    }

    return Papa.unparse(rows, {
      header: true,
      quotes: true,
    })
  }

  private static formatCellValue(value: any, col: ReportColumn): any {
    if (value === null || value === undefined) return ''

    switch (col.format) {
      case 'boolean':
        return value ? 'Yes' : 'No'
      case 'date':
        return new Date(value).toISOString().split('T')[0]
      case 'datetime':
        return new Date(value).toISOString()
      default:
        return value
    }
  }
}
