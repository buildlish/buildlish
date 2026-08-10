/**
 * VisualPdfRenderer — Renders visual templates to PDF using pdfmake.
 *
 * Pipeline:
 * 1. Resolve paper dimensions (mm → points)
 * 2. Build pdfmake document definition with header/body/footer zones
 * 3. Generate PDF buffer
 */

// pdfmake v0.3.x: singleton instance with setFonts/createPdf/getBuffer API.
// Loaded via createRequire because pdfmake ships CJS only.
import { createRequire as __createRequire } from 'module'
const pdfmake: any = __createRequire(import.meta.url)('pdfmake')
import type { TDocumentDefinitions, Content } from 'pdfmake/interfaces'
import type { VisualTemplateDefinition, VisualRenderOptions } from '../visual-types'
import type { DocumentContext } from '../document-types'
import { elementToPdfmake, evaluateDisplayRule, mmToPt } from './ElementToPdfmake'
import { renderBodyZone } from './FlowLayoutEngine'
import { logger } from '../../logger'

/** Standard paper sizes in mm */
const PAPER_SIZES: Record<string, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  a5: { width: 148, height: 210 },
  letter: { width: 215.9, height: 279.4 },
  legal: { width: 215.9, height: 355.6 },
  b5: { width: 176, height: 250 },
}

/** Default fonts for pdfmake */
const fonts = {
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
  Courier: {
    normal: 'Courier',
    bold: 'Courier-Bold',
    italics: 'Courier-Oblique',
    bolditalics: 'Courier-BoldOblique',
  },
  Times: {
    normal: 'Times-Roman',
    bold: 'Times-Bold',
    italics: 'Times-Italic',
    bolditalics: 'Times-BoldItalic',
  },
}

export class VisualPdfRenderer {
  /**
   * Render a visual template to PDF buffer.
   */
  static async render(
    template: VisualTemplateDefinition,
    context: DocumentContext,
    options?: VisualRenderOptions
  ): Promise<Buffer> {
    // 1. Resolve paper size
    const paperKey = template.paperSize?.toLowerCase() || 'a4'
    let paperMM: { width: number; height: number } = options?.paperSize
      ? { width: options.paperSize.width, height: options.paperSize.height }
      : PAPER_SIZES[paperKey] ?? PAPER_SIZES.a4!

    // Swap for landscape
    if (template.orientation === 'landscape') {
      paperMM = { width: paperMM.height, height: paperMM.width }
    }

    const margins = template.margins || { top: 15, right: 15, bottom: 15, left: 15 }

    // 2. Build pdfmake document definition
    const docDefinition: TDocumentDefinitions = {
      pageSize: {
        width: mmToPt(paperMM.width),
        height: mmToPt(paperMM.height),
      },
      pageMargins: [
        mmToPt(margins.left),
        mmToPt(margins.top + template.header.height),
        mmToPt(margins.right),
        mmToPt(margins.bottom + template.footer.height),
      ],

      // Header zone — repeats on every page
      header: (_currentPage: number, _pageCount: number): Content => {
        return this.renderFixedZone(template.header, context, margins)
      },

      // Footer zone — repeats on every page
      footer: (currentPage: number, pageCount: number): Content => {
        const footerContent = this.renderFixedZone(template.footer, context, margins)
        // Add page number
        const pageNum: Content = {
          text: `${currentPage} / ${pageCount}`,
          alignment: 'center',
          fontSize: 8,
          color: '#999999',
          margin: [0, mmToPt(template.footer.height) - 10, 0, 0],
        }

        if (Array.isArray(footerContent)) {
          return [...footerContent, pageNum]
        }
        return [footerContent, pageNum]
      },

      // Body zone — flow layout
      content: renderBodyZone(template.body, context, margins),

      // Default styles
      defaultStyle: {
        font: 'Helvetica',
        fontSize: template.defaultFontSize || 10,
      },

      // Watermark
      ...(this.resolveWatermark(template, context) || {}),
    }

    // 3. Generate PDF buffer
    return this.generatePdf(docDefinition)
  }

  /**
   * Render a fixed-height zone (header or footer) with absolute positioning.
   */
  private static renderFixedZone(
    zone: { height: number; elements: any[] },
    context: DocumentContext,
    margins: { left: number; top: number }
  ): Content {
    const content: Content[] = []

    for (const element of zone.elements) {
      if (!evaluateDisplayRule(element.displayRule, context)) continue

      const pdfNode = elementToPdfmake(element, context)
      if (!pdfNode) continue

      // Position absolutely within the zone
      content.push({
        ...pdfNode,
        absolutePosition: {
          x: mmToPt(margins.left + element.x),
          y: mmToPt(margins.top + element.y),
        },
      })
    }

    return content.length === 1 ? content[0]! : { stack: content }
  }

  /**
   * Resolve watermark from template definition.
   */
  private static resolveWatermark(
    template: VisualTemplateDefinition,
    context: DocumentContext
  ): { watermark?: any } | null {
    if (!template.watermark) return null

    const fieldValue = context.record?.[template.watermark.field]
    if (template.watermark.values.includes(fieldValue)) {
      return {
        watermark: {
          text: String(fieldValue).toUpperCase(),
          color: '#cccccc',
          opacity: 0.15,
          bold: true,
          angle: 330,
        },
      }
    }

    return null
  }

  /**
   * Generate PDF buffer from pdfmake document definition.
   */
  private static async generatePdf(docDefinition: TDocumentDefinitions): Promise<Buffer> {
    try {
      pdfmake.setFonts(fonts)
      const doc = pdfmake.createPdf(docDefinition)
      return await doc.getBuffer()
    } catch (err) {
      logger.error('VisualPdfRenderer: Failed to generate PDF', err)
      throw err
    }
  }
}
