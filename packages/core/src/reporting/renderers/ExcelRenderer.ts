import ExcelJS from 'exceljs'
import type { ReportResult, ReportRenderOptions, ReportColumn } from '../types'

export class ExcelRenderer {
  /**
   * Render a ReportResult into an Excel buffer using exceljs.
   */
  static async render(
    result: ReportResult,
    options: ReportRenderOptions = {}
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'Tedred ERP'
    workbook.created = new Date()

    const title = options.title || result.metadata.title || 'Report'
    const sheetName = title.substring(0, 31).replace(/[\\/*?:\[\]]/g, '')
    const worksheet = workbook.addWorksheet(sheetName)

    const visibleColumns = result.columns.filter(c => !c.hidden)

    // Define columns
    worksheet.columns = visibleColumns.map(col => ({
      header: col.label,
      key: col.field,
      width: col.width || this.getAutoWidth(col),
    }))

    // Style header row
    const headerRow = worksheet.getRow(1)
    headerRow.font = { bold: true, size: 10 }
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F4F6' },
    }
    headerRow.alignment = { vertical: 'middle' }
    headerRow.height = 24

    // Add data rows
    for (const row of result.rows) {
      const values: Record<string, any> = {}
      for (const col of visibleColumns) {
        values[col.field] = this.formatCellValue(row[col.field], col)
      }
      const excelRow = worksheet.addRow(values)
      excelRow.font = { size: 9 }

      // Apply number formatting
      for (let i = 0; i < visibleColumns.length; i++) {
        const col = visibleColumns[i]!
        const cell = excelRow.getCell(i + 1)
        this.applyCellFormat(cell, col)
      }
    }

    // Add totals row
    const hasTotals = Object.keys(result.totals).length > 0
    if (hasTotals) {
      const totalsValues: Record<string, any> = {}
      for (const col of visibleColumns) {
        totalsValues[col.field] = result.totals[col.field] ?? ''
      }
      // Put "Total" label in first column if not an aggregate
      const firstCol = visibleColumns[0]
      if (firstCol && !result.totals[firstCol.field]) {
        totalsValues[firstCol.field] = 'Total'
      }

      const totalsRow = worksheet.addRow(totalsValues)
      totalsRow.font = { bold: true, size: 9 }
      totalsRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE5E7EB' },
      }
    }

    // Freeze header row
    worksheet.views = [{ state: 'frozen', ySplit: 1 }]

    // Auto-filter on all columns
    if (result.rows.length > 0) {
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: visibleColumns.length },
      }
    }

    // Add borders to all data cells
    const lastRow = worksheet.lastRow?.number || 1
    for (let r = 1; r <= lastRow; r++) {
      const row = worksheet.getRow(r)
      for (let c = 1; c <= visibleColumns.length; c++) {
        row.getCell(c).border = {
          top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        }
      }
    }

    const buffer = await workbook.xlsx.writeBuffer()
    return Buffer.from(buffer)
  }

  private static getAutoWidth(col: ReportColumn): number {
    switch (col.format) {
      case 'date': return 14
      case 'datetime': return 20
      case 'currency': return 16
      case 'number': return 14
      case 'percent': return 12
      case 'boolean': return 10
      default: return Math.max(col.label.length + 4, 16)
    }
  }

  private static formatCellValue(value: any, col: ReportColumn): any {
    if (value === null || value === undefined) return ''

    switch (col.format) {
      case 'number':
      case 'currency':
      case 'percent':
        return Number(value)
      case 'boolean':
        return value ? 'Yes' : 'No'
      case 'date':
      case 'datetime':
        return new Date(value)
      default:
        return String(value)
    }
  }

  private static applyCellFormat(cell: ExcelJS.Cell, col: ReportColumn): void {
    switch (col.format) {
      case 'currency':
        cell.numFmt = '#,##0.00'
        break
      case 'number':
        cell.numFmt = '#,##0'
        break
      case 'percent':
        cell.numFmt = '0.0%'
        break
      case 'date':
        cell.numFmt = 'yyyy-mm-dd'
        break
      case 'datetime':
        cell.numFmt = 'yyyy-mm-dd hh:mm'
        break
    }
  }
}
