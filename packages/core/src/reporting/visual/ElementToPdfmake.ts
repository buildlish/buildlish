/**
 * Maps visual template elements to pdfmake content nodes.
 */

import type {
  VisualElement,
  TextElement,
  DataFieldElement,
  ImageElement,
  DataTableElement,
  ChartElement,
  BarcodeElement,
  QrCodeElement,
  ShapeElement,
  LineElement,
  SpacerElement,
  ElementStyle,
  DisplayRule,
  DataTableColumn,
} from '../visual-types'
import type { DocumentContext } from '../document-types'
// bwip-js / chartjs-node-canvas are CJS-only and loaded lazily inside
// barcode/chart code paths. createRequire keeps the existing
// `require('bwip-js')` / `require('chartjs-node-canvas')` call sites
// working now that @buildlish/core is ESM.
import { createRequire as __createRequire } from 'module'
const require = __createRequire(import.meta.url)

/** mm to pdfmake points */
export function mmToPt(mm: number): number {
  return mm * 2.83465
}

/** Resolve a binding path like 'record.name' or 'company.address.city' from context */
export function resolveBinding(binding: string, context: DocumentContext): any {
  const parts = binding.replace(/^\{\{|\}\}$/g, '').trim().split('.')
  let current: any = context
  for (const part of parts) {
    if (current == null) return ''
    current = current[part]
  }
  return current ?? ''
}

/** Resolve {{placeholder}} patterns in text */
export function resolvePlaceholders(text: string, context: DocumentContext): string {
  return text.replace(/\{\{([^}]+)\}\}/g, (_match, path) => {
    const value = resolveBinding(path.trim(), context)
    if (value instanceof Date) return value.toLocaleDateString()
    if (value === null || value === undefined) return ''
    return String(value)
  })
}

/** Check if an element should be displayed based on its display rule */
export function evaluateDisplayRule(rule: DisplayRule | undefined, context: DocumentContext): boolean {
  if (!rule) return true
  const value = resolveBinding(rule.field, context)

  switch (rule.operator) {
    case 'equals': return value === rule.value
    case 'not_equals': return value !== rule.value
    case 'in': return Array.isArray(rule.value) && rule.value.includes(value)
    case 'not_in': return Array.isArray(rule.value) && !rule.value.includes(value)
    case 'is_empty': return value === null || value === undefined || value === ''
    case 'is_not_empty': return value !== null && value !== undefined && value !== ''
    default: return true
  }
}

/** Convert ElementStyle to pdfmake style properties */
function styleToPdfmake(style?: ElementStyle): Record<string, any> {
  if (!style) return {}
  const result: Record<string, any> = {}

  if (style.fontFamily) result.font = style.fontFamily
  if (style.fontSize) result.fontSize = style.fontSize
  if (style.fontWeight === 'bold') result.bold = true
  if (style.fontStyle === 'italic') result.italics = true
  if (style.color) result.color = style.color
  if (style.backgroundColor) result.fillColor = style.backgroundColor
  if (style.textAlign) result.alignment = style.textAlign
  if (style.opacity !== undefined) result.opacity = style.opacity

  return result
}

/** Format a value according to its format type */
function formatValue(
  value: any,
  format?: string,
  currency?: DocumentContext['currency']
): string {
  if (value === null || value === undefined) return ''

  switch (format) {
    case 'currency': {
      const num = Number(value)
      if (isNaN(num)) return String(value)
      const decimals = currency?.decimals ?? 2
      const formatted = num.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      const sym = currency?.symbol || '$'
      return currency?.position === 'after' ? `${formatted} ${sym}` : `${sym} ${formatted}`
    }
    case 'number': {
      const num = Number(value)
      if (isNaN(num)) return String(value)
      return num.toLocaleString()
    }
    case 'percent': {
      const num = Number(value)
      if (isNaN(num)) return String(value)
      return `${num}%`
    }
    case 'date':
      if (value instanceof Date) return value.toLocaleDateString()
      return String(value)
    case 'datetime':
      if (value instanceof Date) return value.toLocaleString()
      return String(value)
    case 'boolean':
      return value ? 'Yes' : 'No'
    default:
      return String(value)
  }
}

function computeAggregate(values: number[], fn: string): number {
  if (values.length === 0) return 0
  switch (fn) {
    case 'sum': return values.reduce((a, b) => a + b, 0)
    case 'avg': return values.reduce((a, b) => a + b, 0) / values.length
    case 'count': return values.length
    case 'min': return Math.min(...values)
    case 'max': return Math.max(...values)
    default: return 0
  }
}

// ── Element Converters ──

function textToPdfmake(el: TextElement, context: DocumentContext): any {
  return {
    text: resolvePlaceholders(el.content, context),
    ...styleToPdfmake(el.style),
  }
}

function dataFieldToPdfmake(el: DataFieldElement, context: DocumentContext): any {
  const raw = resolveBinding(el.binding, context)
  const formatted = formatValue(raw, el.format, context.currency)
  const text = `${el.prefix || ''}${formatted || el.emptyText || ''}${el.suffix || ''}`

  return {
    text,
    ...styleToPdfmake(el.style),
  }
}

function imageToPdfmake(el: ImageElement, context: DocumentContext): any {
  let imageData: string | undefined

  if (el.source === 'static' && el.staticUrl) {
    imageData = el.staticUrl
  } else if (el.source === 'data' && el.binding) {
    imageData = resolveBinding(el.binding, context)
  }

  if (!imageData) {
    return { text: '[Image]', ...styleToPdfmake(el.style) }
  }

  return {
    image: imageData,
    width: mmToPt(el.width),
    height: mmToPt(el.height),
    fit: el.fit === 'contain' ? [mmToPt(el.width), mmToPt(el.height)] : undefined,
  }
}

function dataTableToPdfmake(
  el: DataTableElement,
  context: DocumentContext
): any {
  const rows: any[] = context[el.source] || []
  const tableBody: any[][] = []

  // Header row
  if (el.showHeader !== false) {
    const headerStyleProps = styleToPdfmake(el.headerStyle)
    tableBody.push(
      el.columns.map((col: DataTableColumn) => ({
        text: col.label,
        bold: true,
        alignment: col.align || 'left',
        fillColor: el.headerStyle?.backgroundColor || '#f3f4f6',
        ...headerStyleProps,
      }))
    )
  }

  // Data rows
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const rowNum = el.showRowNumbers ? i + 1 : null

    const cells = el.columns.map((col: DataTableColumn) => ({
      text: formatValue(row[col.field], col.format, context.currency),
      alignment: col.align || (col.format === 'currency' || col.format === 'number' || col.format === 'percent' ? 'right' : 'left'),
      fillColor: el.alternateRowColor && i % 2 === 1 ? el.alternateRowColor : undefined,
      ...styleToPdfmake(col.style),
    }))

    if (rowNum !== null) {
      cells.unshift({ text: String(rowNum), alignment: 'center', fillColor: undefined })
    }

    tableBody.push(cells)
  }

  // Aggregate footer
  const hasAggregates = el.columns.some(c => c.aggregate)
  if (hasAggregates && rows.length > 0) {
    const footerCells = el.columns.map((col: DataTableColumn) => {
      if (!col.aggregate) return { text: '', bold: true }
      const values = rows.map(r => Number(r[col.field]) || 0)
      const result = computeAggregate(values, col.aggregate)
      return {
        text: formatValue(result, col.format, context.currency),
        bold: true,
        alignment: 'right' as const,
      }
    })
    if (el.showRowNumbers) footerCells.unshift({ text: '', bold: true })
    tableBody.push(footerCells)
  }

  // Build column widths
  const widths = el.columns.map((c: DataTableColumn) => `${c.width}%`)
  if (el.showRowNumbers) widths.unshift('auto')

  return {
    table: {
      headerRows: el.showHeader !== false ? 1 : 0,
      widths,
      body: tableBody,
    },
    layout: el.showGridLines !== false ? 'lightHorizontalLines' : 'noBorders',
  }
}

function qrCodeToPdfmake(el: QrCodeElement, context: DocumentContext): any {
  const value = resolveBinding(el.binding, context)
  return {
    qr: String(value || ''),
    fit: mmToPt(Math.min(el.width, el.height)),
  }
}

function barcodeToPdfmake(el: BarcodeElement, context: DocumentContext): any {
  try {
    const bwipjs = require('bwip-js')
    const value = resolveBinding(el.binding, context)
    if (!value) return { text: '[No barcode data]', fontSize: 8, color: '#999999' }

    // Map our types to bwip-js barcode type identifiers
    const bcidMap: Record<string, string> = {
      code128: 'code128',
      code39: 'code39',
      ean13: 'ean13',
      ean8: 'ean8',
      qrcode: 'qrcode',
      datamatrix: 'datamatrix',
      pdf417: 'pdf417',
    }

    const png: Buffer = bwipjs.toBufferSync({
      bcid: bcidMap[el.barcodeType] || 'code128',
      text: String(value),
      scale: 3,
      height: 10,
      includetext: true,
      textxalign: 'center',
    })

    const base64 = `data:image/png;base64,${png.toString('base64')}`

    return {
      image: base64,
      width: mmToPt(el.width),
      height: mmToPt(el.height),
    }
  } catch (err: any) {
    return {
      text: `[Barcode error: ${err.message}]`,
      fontSize: 8,
      color: '#cc0000',
    }
  }
}

function chartToPdfmake(el: ChartElement, context: DocumentContext): any {
  try {
    const { ChartJSNodeCanvas } = require('chartjs-node-canvas')

    const widthPx = Math.round(mmToPt(el.width) * 1.5)  // Higher res for crisp PDF
    const heightPx = Math.round(mmToPt(el.height) * 1.5)

    const chartCanvas = new ChartJSNodeCanvas({ width: widthPx, height: heightPx, backgroundColour: 'white' })

    const rows: any[] = context[el.source] || []
    const labels = rows.map(r => String(r[el.labelField] || ''))
    const values = rows.map(r => Number(r[el.valueField]) || 0)

    const defaultColors = [
      '#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6',
      '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#6366f1',
    ]
    const colors = el.colors?.length ? el.colors : defaultColors

    // Map our chart types to Chart.js types
    const chartTypeMap: Record<string, string> = {
      bar: 'bar',
      line: 'line',
      pie: 'pie',
      donut: 'doughnut',
    }

    const config: any = {
      type: chartTypeMap[el.chartType] || 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: el.chartType === 'pie' || el.chartType === 'donut'
            ? colors.slice(0, values.length)
            : colors[0],
          borderColor: el.chartType === 'line' ? colors[0] : undefined,
          borderWidth: el.chartType === 'line' ? 2 : 1,
          fill: el.chartType === 'line' ? false : undefined,
        }],
      },
      options: {
        responsive: false,
        animation: false,
        plugins: {
          legend: { display: el.showLegend !== false && (el.chartType === 'pie' || el.chartType === 'donut') },
        },
      },
    }

    const png: Buffer = chartCanvas.renderToBufferSync(config)
    const base64 = `data:image/png;base64,${png.toString('base64')}`

    return {
      image: base64,
      width: mmToPt(el.width),
      height: mmToPt(el.height),
    }
  } catch (err: any) {
    return {
      text: `[Chart error: ${err.message}]`,
      fontSize: 8,
      color: '#cc0000',
      width: mmToPt(el.width),
    }
  }
}

function shapeToPdfmake(el: ShapeElement): any {
  const w = mmToPt(el.width)
  const h = mmToPt(el.height)

  if (el.shapeType === 'circle') {
    const r = Math.min(w, h) / 2
    return {
      canvas: [{
        type: 'ellipse' as const,
        x: r,
        y: r,
        r1: r,
        r2: r,
        color: el.fillColor || 'transparent',
        lineColor: el.strokeColor || '#000000',
        lineWidth: el.strokeWidth || 1,
      }],
    }
  }

  return {
    canvas: [{
      type: 'rect' as const,
      x: 0,
      y: 0,
      w,
      h,
      r: el.shapeType === 'rounded_rectangle' ? 4 : 0,
      color: el.fillColor || 'transparent',
      lineColor: el.strokeColor || '#000000',
      lineWidth: el.strokeWidth || 1,
    }],
  }
}

function lineToPdfmake(el: LineElement): any {
  return {
    canvas: [{
      type: 'line' as const,
      x1: 0,
      y1: 0,
      x2: mmToPt(el.x2),
      y2: mmToPt(el.y2),
      lineColor: el.strokeColor || '#000000',
      lineWidth: el.strokeWidth || 1,
      dash: el.strokeStyle === 'dashed' ? { length: 5, space: 3 } :
            el.strokeStyle === 'dotted' ? { length: 1, space: 2 } :
            undefined,
    }],
  }
}

function spacerToPdfmake(el: SpacerElement): any {
  return {
    text: '',
    margin: [0, mmToPt(el.height), 0, 0] as [number, number, number, number],
  }
}

// ── Main Converter ──

/**
 * Convert a VisualElement to a pdfmake content node.
 * Returns null if the element should be hidden (display rule fails).
 */
export function elementToPdfmake(
  element: VisualElement,
  context: DocumentContext
): any | null {
  // Check display rule
  if (!evaluateDisplayRule(element.displayRule, context)) return null

  switch (element.type) {
    case 'text': return textToPdfmake(element as TextElement, context)
    case 'data_field': return dataFieldToPdfmake(element as DataFieldElement, context)
    case 'image': return imageToPdfmake(element as ImageElement, context)
    case 'data_table': return dataTableToPdfmake(element as DataTableElement, context)
    case 'chart': return chartToPdfmake(element as ChartElement, context)
    case 'barcode': return barcodeToPdfmake(element as BarcodeElement, context)
    case 'qrcode': return qrCodeToPdfmake(element as QrCodeElement, context)
    case 'shape': return shapeToPdfmake(element as ShapeElement)
    case 'line': return lineToPdfmake(element as LineElement)
    case 'spacer': return spacerToPdfmake(element as SpacerElement)
    default: return null
  }
}
