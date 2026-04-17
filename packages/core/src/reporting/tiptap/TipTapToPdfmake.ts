/**
 * TipTapToPdfmake — Recursive walker that converts TipTap JSON nodes
 * into pdfmake Content objects. Handles all standard TipTap nodes plus
 * custom MergeField, DataTable, and PageBreak extensions.
 */

import type { Content, ContentText } from 'pdfmake/interfaces'
import type { TipTapNode, TipTapMark, MergeFieldAttrs, DataTableAttrs } from '../tiptap-document-types'
import type { DocumentContext } from '../document-types'

export class TipTapToPdfmake {
  constructor(
    private context: DocumentContext,
    private options: { defaultFont: string; defaultFontSize: number }
  ) {}

  /**
   * Convert a TipTap document node to pdfmake Content array.
   */
  convert(doc: TipTapNode): Content[] {
    if (!doc.content) return []
    return doc.content
      .map(node => this.convertNode(node))
      .filter((n): n is Content => n !== null)
  }

  private convertNode(node: TipTapNode): Content | null {
    switch (node.type) {
      case 'paragraph':
        return this.convertParagraph(node)
      case 'heading':
        return this.convertHeading(node)
      case 'bulletList':
        return this.convertList(node, 'ul')
      case 'orderedList':
        return this.convertList(node, 'ol')
      case 'blockquote':
        return this.convertBlockquote(node)
      case 'horizontalRule':
        return this.convertHorizontalRule()
      case 'table':
        return this.convertTable(node)
      case 'image':
        return this.convertImage(node)
      case 'codeBlock':
        return this.convertCodeBlock(node)
      case 'dataTable':
        return this.convertDataTable(node)
      case 'pageBreak':
        return { text: '', pageBreak: 'after' } as any
      case 'mergeField':
        return this.convertMergeField(node)
      default:
        return null
    }
  }

  // ── Block Nodes ──

  private convertParagraph(node: TipTapNode): Content {
    const inline = this.convertInlineContent(node.content || [])
    if (inline.length === 0) {
      // Empty paragraph — render as spacing
      return { text: '\n', fontSize: this.options.defaultFontSize } as any
    }
    return {
      text: inline,
      alignment: node.attrs?.textAlign || 'left',
      margin: [0, 0, 0, 4],
    } as any
  }

  private convertHeading(node: TipTapNode): Content {
    const level = node.attrs?.level || 1
    const sizeMap: Record<number, number> = { 1: 22, 2: 18, 3: 15 }
    const inline = this.convertInlineContent(node.content || [])
    return {
      text: inline,
      fontSize: sizeMap[level] || 14,
      bold: true,
      margin: [0, level === 1 ? 8 : 4, 0, 4],
      alignment: node.attrs?.textAlign || 'left',
    } as any
  }

  private convertList(node: TipTapNode, type: 'ul' | 'ol'): Content {
    const items = (node.content || [])
      .filter(item => item.type === 'listItem')
      .map(item => this.convertListItem(item))

    return { [type]: items, margin: [0, 2, 0, 4] } as any
  }

  private convertListItem(node: TipTapNode): Content {
    // A listItem can contain paragraphs or nested lists
    const parts: Content[] = []
    for (const child of node.content || []) {
      if (child.type === 'paragraph') {
        const inline = this.convertInlineContent(child.content || [])
        parts.push({ text: inline } as any)
      } else if (child.type === 'bulletList' || child.type === 'orderedList') {
        const nested = this.convertNode(child)
        if (nested) parts.push(nested)
      }
    }
    return parts.length === 1 ? parts[0]! : { stack: parts }
  }

  private convertBlockquote(node: TipTapNode): Content {
    const content: Content[] = []
    for (const child of node.content || []) {
      const converted = this.convertNode(child)
      if (converted) content.push(converted)
    }
    return {
      stack: content,
      margin: [10, 4, 0, 4],
      italics: true,
      color: '#666666',
      border: [true, false, false, false],
      borderColor: ['#cccccc', '#cccccc', '#cccccc', '#cccccc'],
    } as any
  }

  private convertHorizontalRule(): Content {
    return {
      canvas: [
        {
          type: 'line',
          x1: 0,
          y1: 0,
          x2: 515,
          y2: 0,
          lineWidth: 1,
          lineColor: '#cccccc',
        },
      ],
      margin: [0, 8, 0, 8],
    } as any
  }

  private convertCodeBlock(node: TipTapNode): Content {
    const text = (node.content || []).map(n => n.text || '').join('')
    return {
      text,
      font: 'Courier',
      fontSize: 9,
      background: '#f5f5f5',
      margin: [0, 4, 0, 4],
    } as any
  }

  private convertImage(node: TipTapNode): Content | null {
    const src = node.attrs?.src
    if (!src) return null

    const result: any = { image: src }
    if (node.attrs?.width) result.width = Number(node.attrs.width)
    if (node.attrs?.height) result.height = Number(node.attrs.height)
    result.margin = [0, 4, 0, 4]
    return result
  }

  private convertTable(node: TipTapNode): Content {
    const rows = (node.content || []).filter(r => r.type === 'tableRow')
    if (rows.length === 0) return { text: '' }

    const body = rows.map(row => {
      return (row.content || []).map(cell => {
        const isHeader = cell.type === 'tableHeader'
        const cellContent: Content[] = []

        for (const child of cell.content || []) {
          if (child.type === 'paragraph') {
            const inline = this.convertInlineContent(child.content || [])
            cellContent.push({ text: inline } as any)
          }
        }

        const result: any = cellContent.length === 1 ? cellContent[0] : { stack: cellContent }
        if (isHeader) {
          result.bold = true
          result.fillColor = '#f3f4f6'
        }
        return result
      })
    })

    // Determine column count from first row
    const colCount = body[0]?.length || 1
    const widths = Array(colCount).fill('*')

    return {
      table: {
        headerRows: 1,
        widths,
        body,
      },
      layout: 'lightHorizontalLines',
      margin: [0, 4, 0, 8],
    } as any
  }

  // ── Custom Nodes ──

  private convertMergeField(node: TipTapNode): ContentText {
    const attrs = node.attrs as MergeFieldAttrs
    const value = this.resolveBinding(attrs.field)
    const formatted = this.formatValue(value, attrs.format)
    return { text: formatted } as ContentText
  }

  private convertDataTable(node: TipTapNode): Content {
    const attrs = node.attrs as DataTableAttrs
    const rows: any[] = this.context[attrs.source] || []
    const columns = attrs.columns || []

    if (columns.length === 0) return { text: '' }

    // Header row
    const headerRow = columns.map(col => ({
      text: col.label || col.field,
      bold: true,
      fillColor: attrs.headerBgColor || '#f3f4f6',
      alignment: col.align || 'left',
      fontSize: this.options.defaultFontSize - 1,
    }))

    // Data rows
    const dataRows = rows.map((row, i) =>
      columns.map(col => ({
        text: this.formatValue(row[col.field], col.format),
        alignment: col.align || 'left',
        fontSize: this.options.defaultFontSize - 1,
        fillColor:
          attrs.alternateRowColor && i % 2 === 1
            ? attrs.alternateRowColor
            : undefined,
      }))
    )

    // If no data rows, show at least one empty row
    const body = dataRows.length > 0
      ? [headerRow, ...dataRows]
      : [headerRow, columns.map(() => ({ text: '—', color: '#999999' }))]

    const widths = columns.map(col => {
      if (!col.width) return '*'
      if (col.width.endsWith('%')) return col.width
      if (col.width.endsWith('px')) return Number(col.width.replace('px', '')) * 0.75
      return '*'
    })

    return {
      table: {
        headerRows: attrs.showHeader !== false ? 1 : 0,
        widths,
        body,
      },
      layout: attrs.showGridLines !== false ? 'lightHorizontalLines' : 'noBorders',
      margin: [0, 4, 0, 8],
    } as any
  }

  // ── Inline Content ──

  private convertInlineContent(nodes: TipTapNode[]): (string | ContentText)[] {
    const result: (string | ContentText)[] = []

    for (const node of nodes) {
      if (node.type === 'text' && node.text) {
        result.push(this.applyMarks(node.text, node.marks || []))
      } else if (node.type === 'mergeField') {
        result.push(this.convertMergeField(node))
      } else if (node.type === 'hardBreak') {
        result.push({ text: '\n' } as ContentText)
      }
    }

    return result
  }

  private applyMarks(text: string, marks: TipTapMark[]): ContentText {
    const result: any = { text }

    for (const mark of marks) {
      switch (mark.type) {
        case 'bold':
          result.bold = true
          break
        case 'italic':
          result.italics = true
          break
        case 'underline':
          result.decoration = 'underline'
          break
        case 'strike':
          result.decoration = 'lineThrough'
          break
        case 'textStyle':
          if (mark.attrs?.color) result.color = mark.attrs.color
          if (mark.attrs?.fontFamily) result.font = this.mapFont(mark.attrs.fontFamily)
          if (mark.attrs?.fontSize) result.fontSize = parseInt(mark.attrs.fontSize)
          break
        case 'highlight':
          if (mark.attrs?.color) result.background = mark.attrs.color
          break
        case 'link':
          result.link = mark.attrs?.href
          result.color = '#2563eb'
          result.decoration = 'underline'
          break
      }
    }

    return result as ContentText
  }

  // ── Helpers ──

  private resolveBinding(path: string): any {
    const parts = path.split('.')
    let current: any = this.context

    for (const part of parts) {
      if (current == null) return ''
      current = current[part]
    }

    return current ?? ''
  }

  private formatValue(value: any, format?: string): string {
    if (value === null || value === undefined) return ''

    switch (format) {
      case 'currency':
        return this.formatCurrency(Number(value))
      case 'number':
        return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })
      case 'percent':
        return `${Number(value).toFixed(1)}%`
      case 'date': {
        if (value instanceof Date) return value.toLocaleDateString()
        const d = new Date(value)
        return isNaN(d.getTime()) ? String(value) : d.toLocaleDateString()
      }
      default:
        return String(value)
    }
  }

  private formatCurrency(value: number): string {
    const c = this.context.currency
    if (!c) return value.toFixed(2)

    const formatted = value.toLocaleString(undefined, {
      minimumFractionDigits: c.decimals,
      maximumFractionDigits: c.decimals,
    })
    return c.position === 'before'
      ? `${c.symbol} ${formatted}`
      : `${formatted} ${c.symbol}`
  }

  /**
   * Map web font names to pdfmake built-in font names.
   */
  private mapFont(fontFamily: string): string {
    const lower = fontFamily.toLowerCase()
    if (lower.includes('courier') || lower.includes('mono')) return 'Courier'
    if (lower.includes('times') || lower.includes('serif')) return 'Times'
    return 'Helvetica'
  }
}
