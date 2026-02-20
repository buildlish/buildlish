import PDFDocument from 'pdfkit'
import type {
  DocumentTemplateDefinition,
  DocumentContext,
  DocumentRenderOptions,
  DocumentSection,
  HeaderSection,
  DocumentInfoSection,
  PartiesSection,
  TableSection,
  TotalsSection,
  TextSection,
  HtmlSection,
  SpacerSection,
  SignatureSection,
  TableColumnDef,
} from '../document-types'

const MM_TO_PT = 2.83465
const DEFAULT_ACCENT = '#2563eb'
const MARGIN = 40

/**
 * Section-aware PDF renderer for user-definable document templates.
 * Each section type has a dedicated render method.
 */
export class DocumentPdfRenderer {
  static async render(
    template: DocumentTemplateDefinition,
    context: DocumentContext,
    options: DocumentRenderOptions = {}
  ): Promise<Buffer> {
    const orientation = template.orientation || 'portrait'
    const rawW = (options.paperSize?.width || 210) * MM_TO_PT
    const rawH = (options.paperSize?.height || 297) * MM_TO_PT
    // For landscape, swap width and height
    const paperW = orientation === 'landscape' ? Math.max(rawW, rawH) : Math.min(rawW, rawH)
    const paperH = orientation === 'landscape' ? Math.min(rawW, rawH) : Math.max(rawW, rawH)
    const accentColor = options.accentColor || DEFAULT_ACCENT

    const doc = new PDFDocument({
      size: [paperW, paperH] as any,
      layout: orientation,
      margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
      bufferPages: true,
    })

    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))

    const pageWidth = paperW - MARGIN * 2

    // Render each section
    for (const section of template.sections) {
      this.ensureSpace(doc, 40, paperH)
      this.renderSection(doc, section, context, pageWidth, accentColor, paperH)
    }

    // Watermark
    if (template.watermark) {
      const field = template.watermark.field
      const recordValue = String(context.record[field] || '').toLowerCase()
      const shouldWatermark = template.watermark.values.some(
        v => v.toLowerCase() === recordValue
      )
      if (shouldWatermark) {
        this.renderWatermark(doc, recordValue.toUpperCase(), paperW, paperH)
      }
    }

    // Page numbers — disable bottom margin temporarily to prevent PDFKit auto-pagination
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      const savedMargin = (doc.page as any).margins.bottom
      ;(doc.page as any).margins.bottom = 0
      doc.fontSize(7).font('Helvetica').fillColor('#999999')
        .text(`Page ${i + 1} of ${range.count}`, MARGIN, paperH - 25, {
          align: 'center',
          width: pageWidth,
          lineBreak: false,
        })
      ;(doc.page as any).margins.bottom = savedMargin
    }

    doc.end()

    return new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)
    })
  }

  // ── Section Dispatcher ──

  private static renderSection(
    doc: PDFKit.PDFDocument,
    section: DocumentSection,
    context: DocumentContext,
    pageWidth: number,
    accentColor: string,
    pageHeight: number
  ): void {
    switch (section.type) {
      case 'header':
        this.renderHeader(doc, section, context, pageWidth, accentColor)
        break
      case 'document_info':
        this.renderDocumentInfo(doc, section, pageWidth, accentColor)
        break
      case 'parties':
        this.renderParties(doc, section, pageWidth)
        break
      case 'table':
        this.renderTable(doc, section, context, pageWidth, accentColor, pageHeight)
        break
      case 'totals':
        this.renderTotals(doc, section, context, pageWidth)
        break
      case 'text':
        this.renderText(doc, section, pageWidth)
        break
      case 'html':
        this.renderHtml(doc, section, pageWidth)
        break
      case 'spacer':
        this.renderSpacer(doc, section)
        break
      case 'page_break':
        doc.addPage()
        break
      case 'signature':
        this.renderSignature(doc, section, pageWidth)
        break
    }
  }

  // ── Header ──

  private static renderHeader(
    doc: PDFKit.PDFDocument,
    section: HeaderSection,
    context: DocumentContext,
    pageWidth: number,
    accentColor: string
  ): void {
    const company = context.company || {}
    const startY = doc.y
    const accent = section.accentColor || accentColor
    const showLogo = section.showLogo !== false
    const showDetails = section.showCompanyDetails !== false

    let logoWidth = 0

    // Logo
    if (showLogo && company.logo) {
      try {
        const logoData = company.logo.startsWith('data:')
          ? company.logo.split(',')[1]
          : company.logo
        const logoBuffer = Buffer.from(logoData!, 'base64')
        doc.image(logoBuffer, MARGIN, startY, { width: 60, height: 60 })
        logoWidth = 70
      } catch {
        // Logo failed to render — skip silently
      }
    }

    // Company details on the right
    if (showDetails) {
      const detailX = MARGIN + logoWidth
      const detailWidth = pageWidth - logoWidth
      let y = startY

      doc.fontSize(14).font('Helvetica-Bold').fillColor('#000000')
        .text(company.name || '', detailX, y, { width: detailWidth, align: 'right' })
      y += 18

      doc.fontSize(8).font('Helvetica').fillColor('#444444')

      if (company.legalName && company.legalName !== company.name) {
        doc.text(company.legalName, detailX, y, { width: detailWidth, align: 'right' })
        y += 11
      }

      const address = company.address || {}
      const addrParts = [address.street, address.city, address.state, address.zip, address.country]
        .filter(Boolean)
      if (addrParts.length > 0) {
        doc.text(addrParts.join(', '), detailX, y, { width: detailWidth, align: 'right' })
        y += 11
      }

      const contactParts: string[] = []
      if (company.phone) contactParts.push(company.phone)
      if (company.email) contactParts.push(company.email)
      if (company.website) contactParts.push(company.website)
      if (contactParts.length > 0) {
        doc.text(contactParts.join('  |  '), detailX, y, { width: detailWidth, align: 'right' })
        y += 11
      }

      const taxParts: string[] = []
      if (company.taxId) taxParts.push(`Tax ID: ${company.taxId}`)
      if (company.vatNumber) taxParts.push(`VAT: ${company.vatNumber}`)
      if (taxParts.length > 0) {
        doc.text(taxParts.join('  |  '), detailX, y, { width: detailWidth, align: 'right' })
        y += 11
      }

      doc.y = Math.max(doc.y, y)
    }

    // Ensure we're below the logo
    doc.y = Math.max(doc.y, startY + (logoWidth > 0 ? 65 : 0))

    // Accent line
    doc.y += 5
    doc.strokeColor(accent).lineWidth(2)
      .moveTo(MARGIN, doc.y)
      .lineTo(MARGIN + pageWidth, doc.y)
      .stroke()
    doc.y += 8
  }

  // ── Document Info ──

  private static renderDocumentInfo(
    doc: PDFKit.PDFDocument,
    section: DocumentInfoSection,
    pageWidth: number,
    accentColor: string
  ): void {
    const startY = doc.y
    const halfWidth = pageWidth / 2

    // Title on the left
    doc.fontSize(20).font('Helvetica-Bold').fillColor(accentColor)
      .text(section.title || '', MARGIN, startY, { width: halfWidth })

    // Info fields on the right
    let fieldY = startY
    doc.fontSize(9).font('Helvetica').fillColor('#000000')

    for (const field of section.fields) {
      if (!field.value || field.value.trim() === '') continue

      doc.font('Helvetica-Bold').text(field.label + ':', MARGIN + halfWidth, fieldY, {
        width: halfWidth / 2,
        align: 'left',
      })
      doc.font('Helvetica').text(field.value, MARGIN + halfWidth + halfWidth / 2, fieldY, {
        width: halfWidth / 2,
        align: 'left',
      })
      fieldY += 14
    }

    doc.y = Math.max(doc.y, fieldY) + 8
  }

  // ── Parties (Bill To / Ship To) ──

  private static renderParties(
    doc: PDFKit.PDFDocument,
    section: PartiesSection,
    pageWidth: number
  ): void {
    const columns = section.columns || []
    if (columns.length === 0) return

    const colWidth = pageWidth / columns.length
    const startY = doc.y
    let maxY = startY

    for (let i = 0; i < columns.length; i++) {
      const col = columns[i]!
      const x = MARGIN + i * colWidth
      let y = startY

      // Title
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#666666')
        .text(col.title, x, y, { width: colWidth - 10 })
      y += 14

      // Lines
      doc.fontSize(9).font('Helvetica').fillColor('#000000')
      for (const line of col.lines) {
        const trimmed = line.trim().replace(/^,\s*/, '').replace(/,\s*$/, '')
        if (!trimmed || trimmed === ',') continue
        doc.text(trimmed, x, y, { width: colWidth - 10 })
        y += 12
      }

      maxY = Math.max(maxY, y)
    }

    doc.y = maxY + 8
  }

  // ── Table ──

  private static renderTable(
    doc: PDFKit.PDFDocument,
    section: TableSection,
    context: DocumentContext,
    pageWidth: number,
    accentColor: string,
    pageHeight: number
  ): void {
    const rows: any[] = context[section.source] || []
    if (rows.length === 0) return

    const columns = section.columns
    const showRowNumbers = section.showRowNumbers === true
    const headerBg = section.headerBgColor || accentColor

    // Calculate column widths
    const allCols: TableColumnDef[] = showRowNumbers
      ? [{ field: '__rownum', label: '#', width: 5, align: 'center', format: 'string' }, ...columns]
      : columns

    const widths = this.calculateColumnWidths(allCols, pageWidth)

    // Draw header
    this.drawTableHeader(doc, allCols, widths, headerBg)

    // Draw data rows
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const values = allCols.map(col => {
        if (col.field === '__rownum') return String(i + 1)
        return this.formatCellValue(row[col.field], col, context.currency)
      })

      // Page break check — re-draw header on new page
      if (doc.y + 18 > pageHeight - MARGIN) {
        doc.addPage()
        this.drawTableHeader(doc, allCols, widths, headerBg)
      }

      this.drawTableRow(doc, allCols, widths, values, {
        bgColor: i % 2 === 1 ? '#f9fafb' : undefined,
      })
    }
  }

  private static drawTableHeader(
    doc: PDFKit.PDFDocument,
    columns: TableColumnDef[],
    widths: number[],
    bgColor: string
  ): void {
    const labels = columns.map(c => c.label)
    this.drawTableRow(doc, columns, widths, labels, {
      bold: true,
      bgColor,
      textColor: '#ffffff',
      fontSize: 8,
    })
  }

  private static drawTableRow(
    doc: PDFKit.PDFDocument,
    columns: TableColumnDef[],
    widths: number[],
    values: string[],
    opts: { bold?: boolean; bgColor?: string; textColor?: string; fontSize?: number } = {}
  ): void {
    const rowHeight = 16
    const fontSize = opts.fontSize || 8
    const startX = MARGIN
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
      const isRight = col.align === 'right' ||
        (col.format === 'number' || col.format === 'currency' || col.format === 'percent')
      const align = col.align || (isRight ? 'right' : 'left')

      doc.fontSize(fontSize)
        .font(opts.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fillColor(opts.textColor || '#000000')

      doc.text(values[i] || '', x + 3, startY + 3, {
        width: widths[i]! - 6,
        height: rowHeight,
        ellipsis: true,
        align: align as any,
      })
      x += widths[i]!
    }

    // Bottom border
    const totalWidth = widths.reduce((a, b) => a + b, 0)
    doc.strokeColor('#e5e7eb').lineWidth(0.5)
      .moveTo(startX, startY + rowHeight)
      .lineTo(startX + totalWidth, startY + rowHeight)
      .stroke()

    doc.x = startX
    doc.y = startY + rowHeight
  }

  private static calculateColumnWidths(columns: TableColumnDef[], totalWidth: number): number[] {
    const explicitTotal = columns.reduce((sum, c) => sum + (c.width || 0), 0)
    const autoCount = columns.filter(c => !c.width).length

    if (explicitTotal > 0 && autoCount === 0) {
      // All columns have explicit widths — scale proportionally
      const scale = totalWidth / explicitTotal
      return columns.map(c => (c.width || 0) * scale)
    }

    if (explicitTotal > 0) {
      // Mix: convert percentages, distribute rest
      const usedWidth = columns
        .filter(c => c.width)
        .reduce((sum, c) => sum + (c.width! / 100) * totalWidth, 0)
      const autoWidth = (totalWidth - usedWidth) / autoCount
      return columns.map(c =>
        c.width ? (c.width / 100) * totalWidth : Math.max(autoWidth, 30)
      )
    }

    // No widths — distribute equally
    const w = totalWidth / columns.length
    return columns.map(() => w)
  }

  // ── Totals ──

  private static renderTotals(
    doc: PDFKit.PDFDocument,
    section: TotalsSection,
    context: DocumentContext,
    pageWidth: number
  ): void {
    const totalsWidth = 250
    const startX = MARGIN + pageWidth - totalsWidth
    const labelWidth = 140
    const valueWidth = totalsWidth - labelWidth

    doc.y += 5

    for (let i = 0; i < section.rows.length; i++) {
      const row = section.rows[i]!
      const isBold = row.bold === true

      // Draw separator before bold/last row
      if (isBold) {
        doc.strokeColor('#000000').lineWidth(0.5)
          .moveTo(startX, doc.y)
          .lineTo(startX + totalsWidth, doc.y)
          .stroke()
        doc.y += 4
      }

      const fontSize = isBold ? 10 : 9
      const font = isBold ? 'Helvetica-Bold' : 'Helvetica'

      doc.fontSize(fontSize).font(font).fillColor('#000000')
        .text(row.label, startX, doc.y, { width: labelWidth, align: 'left' })

      // Format value as currency if it looks numeric
      let displayValue = row.value
      const numVal = parseFloat(row.value)
      if (!isNaN(numVal)) {
        displayValue = this.formatCurrency(numVal, context.currency)
      }

      doc.fontSize(fontSize).font(font)
        .text(displayValue, startX + labelWidth, doc.y - (isBold ? fontSize + 2 : fontSize + 1), {
          width: valueWidth,
          align: 'right',
        })

      doc.y += isBold ? 4 : 2
    }

    doc.y += 5
  }

  // ── Text ──

  private static renderText(
    doc: PDFKit.PDFDocument,
    section: TextSection,
    pageWidth: number
  ): void {
    if (!section.content || section.content.trim() === '') return

    const fontSize = section.fontSize || 9
    const font = section.bold ? 'Helvetica-Bold' : 'Helvetica'
    const align = section.align || 'left'

    doc.fontSize(fontSize).font(font).fillColor('#333333')
      .text(section.content, MARGIN, doc.y, {
        width: pageWidth,
        align: align as any,
      })
    doc.y += 4
  }

  // ── HTML (basic: strip tags, render as text) ──

  private static renderHtml(
    doc: PDFKit.PDFDocument,
    section: HtmlSection,
    pageWidth: number
  ): void {
    if (!section.content) return

    // Basic HTML → text conversion
    let text = section.content
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .trim()

    if (!text) return

    doc.fontSize(9).font('Helvetica').fillColor('#333333')
      .text(text, MARGIN, doc.y, { width: pageWidth })
    doc.y += 4
  }

  // ── Spacer ──

  private static renderSpacer(doc: PDFKit.PDFDocument, section: SpacerSection): void {
    const height = section.height || 20
    doc.y += height
  }

  // ── Signature ──

  private static renderSignature(
    doc: PDFKit.PDFDocument,
    section: SignatureSection,
    pageWidth: number
  ): void {
    const columns = section.columns || []
    if (columns.length === 0) return

    const colWidth = pageWidth / columns.length
    const startY = doc.y + 40 // space before signature lines

    for (let i = 0; i < columns.length; i++) {
      const col = columns[i]!
      const x = MARGIN + i * colWidth
      const lineWidth = colWidth * 0.7

      if (col.showLine !== false) {
        doc.strokeColor('#000000').lineWidth(0.5)
          .moveTo(x, startY)
          .lineTo(x + lineWidth, startY)
          .stroke()
      }

      doc.fontSize(8).font('Helvetica').fillColor('#666666')
        .text(col.label, x, startY + 5, { width: lineWidth })
    }

    doc.y = startY + 25
  }

  // ── Watermark ──

  private static renderWatermark(
    doc: PDFKit.PDFDocument,
    text: string,
    paperW: number,
    paperH: number
  ): void {
    const range = doc.bufferedPageRange()
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i)
      doc.save()
      doc.fontSize(72).font('Helvetica-Bold').fillColor('#000000').opacity(0.06)

      const textWidth = doc.widthOfString(text)
      const textHeight = doc.currentLineHeight()

      // Center and rotate
      const cx = paperW / 2
      const cy = paperH / 2

      doc.translate(cx, cy)
      doc.rotate(-45, { origin: [0, 0] })
      doc.text(text, -textWidth / 2, -textHeight / 2, { lineBreak: false })
      doc.restore()
    }
  }

  // ── Helpers ──

  private static ensureSpace(
    doc: PDFKit.PDFDocument,
    needed: number,
    pageHeight: number
  ): void {
    if (doc.y + needed > pageHeight - MARGIN) {
      doc.addPage()
    }
  }

  private static formatCellValue(
    value: any,
    col: TableColumnDef,
    currency?: DocumentContext['currency']
  ): string {
    if (value === null || value === undefined) return ''

    switch (col.format) {
      case 'currency':
        return this.formatCurrency(Number(value), currency)
      case 'number':
        return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })
      case 'percent':
        return `${Number(value).toFixed(1)}%`
      default:
        return String(value)
    }
  }

  private static formatCurrency(
    value: number,
    currency?: DocumentContext['currency']
  ): string {
    if (!currency) {
      return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }

    const formatted = value.toLocaleString(undefined, {
      minimumFractionDigits: currency.decimals,
      maximumFractionDigits: currency.decimals,
    })

    return currency.position === 'before'
      ? `${currency.symbol} ${formatted}`
      : `${formatted} ${currency.symbol}`
  }
}
