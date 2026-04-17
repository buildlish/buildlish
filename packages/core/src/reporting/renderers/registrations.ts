/**
 * Built-in renderer registrations.
 * Called once at startup to register existing renderers with PrintService.
 */

import { PrintService, type TemplateRenderer, type RenderResult, type RenderOptions } from '../PrintService'
import { DocumentPdfRenderer } from './DocumentPdfRenderer'
import { DocumentTemplateEngine } from '../DocumentTemplateEngine'
import { VisualPdfRenderer } from '../visual/VisualPdfRenderer'
import type { DocumentTemplateDefinition, DocumentContext, DocumentRenderOptions } from '../document-types'
import type { VisualTemplateDefinition } from '../visual-types'
import { TipTapTemplateRenderer } from '../tiptap/TipTapRenderer'

// ── Legacy Document Renderer (section-based, pdfkit) ──

const LegacyDocumentRenderer: TemplateRenderer = {
  type: 'document',
  supportedFormats: ['pdf'],

  async render(
    template: DocumentTemplateDefinition,
    context: DocumentContext,
    options?: RenderOptions
  ): Promise<RenderResult> {
    const renderOptions: DocumentRenderOptions = {}
    if (options?.paperSize) renderOptions.paperSize = options.paperSize
    if (options?.accentColor) renderOptions.accentColor = options.accentColor

    // Resolve placeholders in sections
    const resolvedSections = DocumentTemplateEngine.resolveAllSections(
      template.sections,
      context
    )

    const buffer = await DocumentPdfRenderer.render(
      { ...template, sections: resolvedSections },
      context,
      renderOptions
    )

    return {
      buffer,
      contentType: 'application/pdf',
      filename: 'document.pdf',
    }
  },
}

// ── Visual Renderer (element-based, pdfmake) ──

const VisualTemplateRenderer: TemplateRenderer = {
  type: 'visual',
  supportedFormats: ['pdf'],

  async render(
    template: VisualTemplateDefinition,
    context: DocumentContext,
    options?: RenderOptions
  ): Promise<RenderResult> {
    const buffer = await VisualPdfRenderer.render(
      template,
      context,
      { paperSize: options?.paperSize }
    )

    return {
      buffer,
      contentType: 'application/pdf',
      filename: 'document.pdf',
    }
  },
}

// ── Register all built-in renderers ──

export function registerBuiltInRenderers(): void {
  PrintService.register(LegacyDocumentRenderer)
  PrintService.register(VisualTemplateRenderer)
  PrintService.register(TipTapTemplateRenderer)
}
