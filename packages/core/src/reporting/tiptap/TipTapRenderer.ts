/**
 * TipTapRenderer — TemplateRenderer implementation for TipTap v2 document templates.
 * Converts TipTap JSON → pdfmake document definition → PDF buffer.
 */

// pdfmake v0.3.x: singleton instance with setFonts/createPdf/getBuffer API.
// Loaded via createRequire because pdfmake ships CJS only and the package
// surface relies on a side-effect singleton (no clean ESM default).
import { createRequire as __createRequire } from 'module'
const pdfmake: any = __createRequire(import.meta.url)('pdfmake')
import type { TDocumentDefinitions, Content } from 'pdfmake/interfaces'
import type { TipTapDocumentDefinition } from '../tiptap-document-types'
import type { DocumentContext } from '../document-types'
import type { TemplateRenderer, RenderResult, RenderOptions } from '../PrintService'
import { TipTapToPdfmake } from './TipTapToPdfmake'
import { logger } from '../../logger'

/** Standard paper sizes in mm */
const PAPER_SIZES: Record<string, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  A5: { width: 148, height: 210 },
  Letter: { width: 215.9, height: 279.4 },
  Legal: { width: 215.9, height: 355.6 },
}

/** pdfmake built-in fonts */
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

function mmToPt(mm: number): number {
  return mm * 2.83465
}

/**
 * TemplateRenderer implementation for TipTap document templates.
 * Registered with PrintService as type 'document-v2'.
 */
export const TipTapTemplateRenderer: TemplateRenderer = {
  type: 'document-v2',
  supportedFormats: ['pdf'],

  async render(
    template: TipTapDocumentDefinition,
    context: DocumentContext,
    options?: RenderOptions
  ): Promise<RenderResult> {
    const converter = new TipTapToPdfmake(context, {
      defaultFont: template.defaultFont || 'Helvetica',
      defaultFontSize: template.defaultFontSize || 11,
    })

    const pageSetup = template.pageSetup || {
      paperSize: 'A4',
      orientation: 'portrait',
      margins: { top: 20, right: 15, bottom: 20, left: 15 },
    }

    // Resolve paper size
    let paperMM = options?.paperSize
      || PAPER_SIZES[pageSetup.paperSize]
      || PAPER_SIZES.A4!

    if (pageSetup.orientation === 'landscape') {
      paperMM = {
        width: Math.max(paperMM.width, paperMM.height),
        height: Math.min(paperMM.width, paperMM.height),
      }
    }

    const margins = pageSetup.margins

    // Convert body content
    const bodyContent = converter.convert(template.content)

    // Header function (optional)
    const headerFn = template.header
      ? (): Content => {
          const headerConverter = new TipTapToPdfmake(context, {
            defaultFont: template.defaultFont || 'Helvetica',
            defaultFontSize: template.defaultFontSize || 11,
          })
          const content = headerConverter.convert(template.header!)
          return { stack: content, margin: [mmToPt(margins.left), mmToPt(5), mmToPt(margins.right), 0] }
        }
      : undefined

    // Footer function with page numbering
    const footerFn = template.footer
      ? (currentPage: number, pageCount: number): Content => {
          const footerContext = {
            ...context,
            page: { number: currentPage, count: pageCount },
          }
          const footerConverter = new TipTapToPdfmake(footerContext, {
            defaultFont: template.defaultFont || 'Helvetica',
            defaultFontSize: template.defaultFontSize || 11,
          })
          const content = footerConverter.convert(template.footer!)
          return { stack: content, margin: [mmToPt(margins.left), 0, mmToPt(margins.right), mmToPt(5)] }
        }
      : (currentPage: number, pageCount: number): Content => ({
          text: `${currentPage} / ${pageCount}`,
          alignment: 'center',
          fontSize: 8,
          color: '#999999',
          margin: [0, 10, 0, 0],
        })

    // Build pdfmake document definition
    const docDefinition: TDocumentDefinitions = {
      pageSize: {
        width: mmToPt(paperMM.width),
        height: mmToPt(paperMM.height),
      },
      pageMargins: [
        mmToPt(margins.left),
        mmToPt(margins.top),
        mmToPt(margins.right),
        mmToPt(margins.bottom),
      ],
      content: bodyContent,
      header: headerFn,
      footer: footerFn,
      defaultStyle: {
        font: template.defaultFont || 'Helvetica',
        fontSize: template.defaultFontSize || 11,
      },
      ...resolveWatermark(template, context),
    }

    // Generate PDF
    const buffer = await generatePdf(docDefinition)

    return {
      buffer,
      contentType: 'application/pdf',
      filename: 'document.pdf',
    }
  },
}

function resolveWatermark(
  template: TipTapDocumentDefinition,
  context: DocumentContext
): Record<string, any> {
  if (!template.watermark) return {}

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

  return {}
}

async function generatePdf(docDefinition: TDocumentDefinitions): Promise<Buffer> {
  try {
    pdfmake.setFonts(fonts)
    const doc = pdfmake.createPdf(docDefinition)
    return await doc.getBuffer()
  } catch (err) {
    logger.error('TipTapRenderer: Failed to generate PDF', err)
    throw err
  }
}
