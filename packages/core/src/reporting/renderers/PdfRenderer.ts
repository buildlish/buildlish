import PDFDocument from 'pdfkit'
import type { ReportResult, ReportRenderOptions, ReportColumn } from '../types'

export class PdfRenderer {
  static async render(
    result: ReportResult,
    options: ReportRenderOptions = {}
  ): Promise<Buffer> {
    const title = options.title || result.metadata.title || 'Report'
    const isLandscape = options.orientation === 'landscape' || result.columns.length > 6

    // Convert mm to points (1mm = 2.83465pt)
    const MM_TO_PT = 2.83465
    const paperW = (options.paperSize?.width || 210) * MM_TO_PT
    const paperH = (options.paperSize?.height || 297) * MM_TO_PT

    const doc = new PDFDocument({
      size: [paperW, paperH] as any,
      layout: isLandscape ? 'landscape' : 'portrait',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      bufferPages: true,
    })

    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))

    const pageWidth = (isLandscape ? paperH : paperW) - 80 // minus margins

    // Title
    doc.fontSize(16).font('Helvetica-Bold').text(title, { align: 'left' })
    doc.moveDown(0.3)

    // Subtitle
    const subtitle = options.subtitle || `Generated: ${new Date(result.metadata.executedAt).toLocaleString()}`
    doc.fontSize(8).font('Helvetica').fillColor('#666666').text(subtitle)
    doc.fillColor('#000000')

    // Filters summary
    const filterEntries = Object.entries(result.metadata.filters).filter(([_, v]) => v !== undefined && v !== '')
    if (filterEntries.length > 0) {
      doc.fontSize(7).fillColor('#888888')
        .text('Filters: ' + filterEntries.map(([k, v]) => `${k}: ${v}`).join(', '))
      doc.fillColor('#000000')
    }

    doc.moveDown(0.8)

    // Table
    const visibleColumns = result.columns.filter(c => !c.hidden)
    const colWidths = this.calculateColumnWidths(visibleColumns, pageWidth)

    // Header row
    this.drawTableRow(doc, visibleColumns, colWidths, visibleColumns.map(c => c.label), {
      bold: true,
      bgColor: '#f3f4f6',
      fontSize: 8,
    })

    // Data rows
    for (const row of result.rows) {
      const values = visibleColumns.map(col => this.formatCell(row[col.field], col))

      if (doc.y + 18 > doc.page.height - 40) {
        doc.addPage()
      }

      this.drawTableRow(doc, visibleColumns, colWidths, values, { fontSize: 8 })
    }

    // Totals row
    if (Object.keys(result.totals).length > 0) {
      const totals = visibleColumns.map((col, i) => {
        if (result.totals[col.field] !== undefined) {
          return this.formatCell(result.totals[col.field], col)
        }
        return i === 0 ? 'Total' : ''
      })

      if (doc.y + 18 > doc.page.height - 40) {
        doc.addPage()
      }

      this.drawTableRow(doc, visibleColumns, colWidths, totals, {
        bold: true,
        bgColor: '#e5e7eb',
        fontSize: 8,
      })
    }

    // Record count
    doc.moveDown(0.5)
    doc.fontSize(7).fillColor('#888888').text(`Total records: ${result.metadata.total}`)

    // Page numbers
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      doc.fontSize(7).fillColor('#888888')
        .text(`Page ${i + 1} of ${range.count}`, 40, doc.page.height - 30, {
          align: 'center',
          width: pageWidth,
        })
    }

    doc.end()

    return new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)
    })
  }

  private static calculateColumnWidths(columns: ReportColumn[], totalWidth: number): number[] {
    const explicitTotal = columns.reduce((sum, c) => sum + (c.width || 0), 0)
    const autoCount = columns.filter(c => !c.width).length

    if (autoCount === 0) {
      const scale = totalWidth / explicitTotal
      return columns.map(c => (c.width || 0) * scale)
    }

    const autoWidth = (totalWidth - explicitTotal) / autoCount
    return columns.map(c => c.width || Math.max(autoWidth, 40))
  }

  private static drawTableRow(
    doc: PDFKit.PDFDocument,
    columns: ReportColumn[],
    widths: number[],
    values: string[],
    opts: { bold?: boolean; bgColor?: string; fontSize?: number } = {}
  ) {
    const rowHeight = 16
    const fontSize = opts.fontSize || 8
    const startX = 40
    const startY = doc.y

    // Background
    if (opts.bgColor) {
      const totalWidth = widths.reduce((a, b) => a + b, 0)
      doc.rect(startX, startY, totalWidth, rowHeight).fill(opts.bgColor)
    }

    // Cell text
    let x = startX
    for (let i = 0; i < values.length; i++) {
      const col = columns[i]!
      const isNumeric = col.format === 'number' || col.format === 'currency' || col.format === 'percent'

      doc.fontSize(fontSize)
        .font(opts.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fillColor('#000000')

      const textOpts: PDFKit.Mixins.TextOptions = {
        width: widths[i]! - 6,
        height: rowHeight,
        ellipsis: true,
        align: isNumeric ? 'right' : 'left',
      }

      doc.text(values[i] || '', x + 3, startY + 3, textOpts)
      x += widths[i]!
    }

    // Bottom border
    const totalWidth = widths.reduce((a, b) => a + b, 0)
    doc.strokeColor('#d1d5db').lineWidth(0.5)
      .moveTo(startX, startY + rowHeight)
      .lineTo(startX + totalWidth, startY + rowHeight)
      .stroke()

    doc.x = startX
    doc.y = startY + rowHeight
  }

  private static formatCell(value: any, col: ReportColumn): string {
    if (value === null || value === undefined) return ''

    switch (col.format) {
      case 'number':
        return Number(value).toLocaleString()
      case 'currency':
        return Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      case 'percent':
        return `${(Number(value) * 100).toFixed(1)}%`
      case 'date':
        return new Date(value).toLocaleDateString()
      case 'datetime':
        return new Date(value).toLocaleString()
      case 'boolean':
        return value ? 'Yes' : 'No'
      default:
        return String(value)
    }
  }
}
