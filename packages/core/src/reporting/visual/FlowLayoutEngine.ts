/**
 * FlowLayoutEngine — Processes the body zone for PDF rendering.
 *
 * Body zone uses a flow model:
 * - Elements are sorted by Y position
 * - Grouped into "rows" (elements at overlapping Y positions)
 * - DataTable elements expand with data (pdfmake handles pagination)
 * - Non-DataTable rows render with margins based on their Y offset
 */

import type { ZoneDefinition, VisualElement, DataTableElement } from '../visual-types'
import type { DocumentContext } from '../document-types'
import { elementToPdfmake, evaluateDisplayRule, mmToPt } from './ElementToPdfmake'

interface ElementRow {
  yStart: number
  yEnd: number
  elements: VisualElement[]
}

/**
 * Group elements into rows based on vertical overlap.
 * Elements whose Y ranges overlap are considered part of the same row.
 */
function groupIntoRows(elements: VisualElement[]): ElementRow[] {
  if (elements.length === 0) return []

  const sorted = [...elements].sort((a, b) => a.y - b.y)
  const rows: ElementRow[] = []

  const first = sorted[0]!
  let currentRow: ElementRow = {
    yStart: first.y,
    yEnd: first.y + first.height,
    elements: [first],
  }

  for (let i = 1; i < sorted.length; i++) {
    const el = sorted[i]!
    // If this element's top is within the current row's vertical range, merge
    if (el.y < currentRow.yEnd) {
      currentRow.elements.push(el)
      currentRow.yEnd = Math.max(currentRow.yEnd, el.y + el.height)
    } else {
      rows.push(currentRow)
      currentRow = {
        yStart: el.y,
        yEnd: el.y + el.height,
        elements: [el],
      }
    }
  }
  rows.push(currentRow)

  return rows
}

/**
 * Render a row of non-DataTable elements as positioned content.
 * Uses columns layout to simulate horizontal positioning.
 */
function renderPositionedRow(
  row: ElementRow,
  context: DocumentContext,
  _margins: { left: number }
): any[] {
  const content: any[] = []

  for (const el of row.elements) {
    const pdfNode = elementToPdfmake(el, context)
    if (!pdfNode) continue

    // Apply positioning via margin
    const leftOffset = mmToPt(el.x)
    const topOffset = mmToPt(el.y - row.yStart)

    content.push({
      ...pdfNode,
      margin: [leftOffset, topOffset, 0, 0] as [number, number, number, number],
      width: mmToPt(el.width),
    })
  }

  return content
}

/**
 * Process the body zone and produce pdfmake content array.
 * Handles flow layout with expanding DataTable elements.
 */
export function renderBodyZone(
  zone: ZoneDefinition,
  context: DocumentContext,
  margins: { left: number; right: number }
): any[] {
  // Filter visible elements
  const visibleElements = zone.elements.filter(
    el => evaluateDisplayRule(el.displayRule, context)
  )

  if (visibleElements.length === 0) return []

  // Group into rows
  const rows = groupIntoRows(visibleElements)
  const content: any[] = []
  let prevRowEnd = 0

  for (const row of rows) {
    // Add vertical spacing between rows
    const gap = row.yStart - prevRowEnd
    if (gap > 1) {
      content.push({
        text: '',
        margin: [0, mmToPt(gap), 0, 0] as [number, number, number, number],
      })
    }

    // Check if this row contains a DataTable
    const tableElement = row.elements.find(
      el => el.type === 'data_table'
    ) as DataTableElement | undefined

    if (tableElement) {
      // Render DataTable — it auto-expands and pdfmake handles page breaks
      const tablePdf = elementToPdfmake(tableElement, context)
      if (tablePdf) {
        // Add left margin to position the table
        tablePdf.margin = [mmToPt(tableElement.x), 0, 0, mmToPt(4)]
        content.push(tablePdf)
      }

      // Also render non-table elements in this row (e.g., labels above/beside table)
      for (const el of row.elements) {
        if (el.type === 'data_table') continue
        const pdfNode = elementToPdfmake(el, context)
        if (pdfNode) {
          content.push({
            ...pdfNode,
            margin: [mmToPt(el.x), 0, 0, 0] as [number, number, number, number],
          })
        }
      }
    } else {
      // Render positioned elements
      const rowContent = renderPositionedRow(row, context, margins)
      content.push(...rowContent)
    }

    prevRowEnd = row.yEnd
  }

  return content
}
