/**
 * PrintService — Unified print engine with renderer registry.
 *
 * Replaces the hardcoded if/else chain in print.ts with a clean,
 * extensible architecture. Renderers register themselves by template type,
 * and PrintService dispatches to the right one automatically.
 *
 * Features:
 * - Registry-based renderer dispatch
 * - Single record + batch printing
 * - Preview with in-memory templates
 * - Multi-format output (PDF, Excel, CSV)
 */

import { BaseModel } from '../model/BaseModel'
import { ModelRegistry } from '../model/registry'
import { DocumentContextBuilder } from './DocumentContextBuilder'
import { logger } from '../logger'
import type { DocumentContext } from './document-types'

// ── Interfaces ──

export interface RenderResult {
  buffer: Buffer
  contentType: string
  filename: string
}

export interface RenderOptions {
  paperSize?: { width: number; height: number }
  format?: 'pdf' | 'html' | 'xlsx' | 'csv'
  accentColor?: string
  [key: string]: any
}

export interface TemplateRenderer {
  /** Template type this renderer handles (e.g., 'visual', 'document', 'spreadsheet') */
  readonly type: string
  /** Output formats this renderer supports */
  readonly supportedFormats: string[]
  /** Render a template with resolved data context */
  render(template: any, context: DocumentContext, options?: RenderOptions): Promise<RenderResult>
}

export interface TemplateInfo {
  id: string
  name: string
  description?: string
  type: string
  orientation?: string
}

// ── PrintService ──

export class PrintService {
  private static renderers = new Map<string, TemplateRenderer>()

  /**
   * Register a renderer for a template type.
   * Later registrations override earlier ones (allows upgrading renderers).
   */
  static register(renderer: TemplateRenderer): void {
    this.renderers.set(renderer.type, renderer)
    logger.info(`PrintService: registered renderer for '${renderer.type}' (formats: ${renderer.supportedFormats.join(', ')})`)
  }

  /**
   * Get the renderer for a template type.
   */
  static getRenderer(type: string): TemplateRenderer | undefined {
    return this.renderers.get(type)
  }

  /**
   * List all registered renderer types.
   */
  static getRegisteredTypes(): string[] {
    return Array.from(this.renderers.keys())
  }

  /**
   * List available print templates for a model.
   */
  static async getTemplates(modelTableName: string): Promise<TemplateInfo[]> {
    const templateModel = ModelRegistry.get('report_templates')
    if (!templateModel) return []

    const templates = await templateModel.findAll({
      where: { model: modelTableName },
    } as any) as any[]

    const registeredTypes = new Set(this.renderers.keys())

    return templates
      .filter((t: any) => {
        const defType = this.resolveTemplateType(t.definition)
        return defType && registeredTypes.has(defType)
      })
      .map((t: any) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        type: this.resolveTemplateType(t.definition) || 'unknown',
        orientation: t.definition?.orientation || 'portrait',
      }))
  }

  /**
   * Render a single record to a document.
   */
  static async render(
    modelClass: typeof BaseModel,
    recordId: string,
    opts: {
      templateId?: string
      format?: string
      options?: Record<string, any>
    } = {}
  ): Promise<RenderResult> {
    const template = await this.resolveTemplate(modelClass, opts.templateId)
    const templateType = this.resolveTemplateType(template.definition)

    if (!templateType) {
      throw new Error('Template has no recognizable type')
    }

    const renderer = this.renderers.get(templateType)
    if (!renderer) {
      throw new Error(`No renderer registered for template type '${templateType}'`)
    }

    // Build data context
    const context = await DocumentContextBuilder.build(modelClass, recordId, template.definition)

    // Resolve paper size
    const paperSize = await this.resolvePaperSize(opts.options?.paperSizeId || template.paperSizeId)
    const renderOptions: RenderOptions = {
      ...opts.options,
      paperSize,
      format: (opts.format as any) || 'pdf',
    }

    const result = await renderer.render(template.definition, context, renderOptions)

    // Override filename with record-specific name
    const docName = context.record.name || context.record.id || recordId
    const safeFilename = String(docName).replace(/[^a-zA-Z0-9_-]/g, '_')

    return {
      ...result,
      filename: `${safeFilename}.${this.getExtension(result.contentType)}`,
    }
  }

  /**
   * Render multiple records into one merged document.
   * For PDF: each record starts on a new page.
   */
  static async renderBatch(
    modelClass: typeof BaseModel,
    recordIds: string[],
    opts: {
      templateId?: string
      options?: Record<string, any>
    } = {}
  ): Promise<RenderResult> {
    if (recordIds.length === 0) {
      throw new Error('No record IDs provided for batch print')
    }

    // For single record, just use render()
    if (recordIds.length === 1) {
      return this.render(modelClass, recordIds[0]!, opts)
    }

    const template = await this.resolveTemplate(modelClass, opts.templateId)
    const templateType = this.resolveTemplateType(template.definition)

    if (!templateType) {
      throw new Error('Template has no recognizable type')
    }

    const renderer = this.renderers.get(templateType)
    if (!renderer) {
      throw new Error(`No renderer registered for template type '${templateType}'`)
    }

    const paperSize = await this.resolvePaperSize(opts.options?.paperSizeId || template.paperSizeId)
    const renderOptions: RenderOptions = { ...opts.options, paperSize }

    // Render each record individually then merge PDFs
    const buffers: Buffer[] = []
    for (const recordId of recordIds) {
      const context = await DocumentContextBuilder.build(modelClass, recordId, template.definition)
      const result = await renderer.render(template.definition, context, renderOptions)
      buffers.push(result.buffer)
    }

    // Merge PDF buffers using pdf-lib (lazy import)
    const mergedBuffer = await this.mergePdfBuffers(buffers)

    const modelName = modelClass.getTableName()
    return {
      buffer: mergedBuffer,
      contentType: 'application/pdf',
      filename: `${modelName}_batch_${recordIds.length}.pdf`,
    }
  }

  /**
   * Preview a template with real or sample data (template doesn't need to be saved).
   */
  static async preview(
    modelClass: typeof BaseModel,
    opts: {
      template: any
      recordId?: string
      options?: Record<string, any>
    }
  ): Promise<RenderResult> {
    const templateType = this.resolveTemplateType(opts.template)

    if (!templateType) {
      throw new Error('Template has no recognizable type')
    }

    const renderer = this.renderers.get(templateType)
    if (!renderer) {
      throw new Error(`No renderer registered for template type '${templateType}'`)
    }

    let context: DocumentContext

    if (opts.recordId) {
      // Use real record data
      context = await DocumentContextBuilder.build(modelClass, opts.recordId, opts.template)
    } else {
      // Build minimal sample context
      context = {
        record: { id: 'PREVIEW', name: 'Sample Record' },
        company: { name: 'Sample Company', email: 'info@example.com' },
      }
    }

    const renderOptions: RenderOptions = { ...opts.options }
    return renderer.render(opts.template, context, renderOptions)
  }

  // ── Private Helpers ──

  /**
   * Determine the template type from a definition object.
   * Handles both new (version 2) and legacy formats.
   */
  private static resolveTemplateType(definition: any): string | null {
    if (!definition) return null

    // Explicit type field
    if (definition.type) {
      // TipTap v2 document templates register as 'document-v2'
      if (definition.type === 'document' && definition.version === 2) {
        return 'document-v2'
      }
      return definition.type
    }

    return null
  }

  /**
   * Find a template by ID or get the first matching template for a model.
   */
  private static async resolveTemplate(
    modelClass: typeof BaseModel,
    templateId?: string
  ): Promise<any> {
    const templateModel = ModelRegistry.get('report_templates')
    if (!templateModel) {
      throw new Error('Report template system not available')
    }

    if (templateId) {
      const template = await templateModel.findById(templateId) as any
      if (!template) {
        throw new Error(`Print template '${templateId}' not found`)
      }
      return template
    }

    // Find the first printable template for this model
    const templates = await templateModel.findAll({
      where: { model: modelClass.getTableName() },
    } as any) as any[]

    const registeredTypes = new Set(this.renderers.keys())
    const match = templates.find((t: any) => {
      const type = this.resolveTemplateType(t.definition)
      return type && registeredTypes.has(type)
    })

    if (!match) {
      throw new Error(`No print template found for model '${modelClass.getTableName()}'`)
    }

    return match
  }

  /**
   * Resolve paper size from DB.
   */
  private static async resolvePaperSize(
    paperSizeId?: string
  ): Promise<{ width: number; height: number } | undefined> {
    if (!paperSizeId) return undefined

    const paperSizeModel = ModelRegistry.get('paper_sizes')
    if (!paperSizeModel) return undefined

    const ps = await paperSizeModel.findById(paperSizeId) as any
    return ps ? { width: Number(ps.width), height: Number(ps.height) } : undefined
  }

  /**
   * Merge multiple PDF buffers into one using pdf-lib.
   */
  private static async mergePdfBuffers(buffers: Buffer[]): Promise<Buffer> {
    try {
      const { PDFDocument } = await import('pdf-lib')
      const merged = await PDFDocument.create()

      for (const buf of buffers) {
        const doc = await PDFDocument.load(buf)
        const pages = await merged.copyPages(doc, doc.getPageIndices())
        pages.forEach((page: any) => merged.addPage(page))
      }

      const bytes = await merged.save()
      return Buffer.from(bytes)
    } catch {
      // If pdf-lib not available, return first buffer with warning
      logger.warn('PrintService: pdf-lib not available for merging, returning first document only')
      return buffers[0]!
    }
  }

  /**
   * Get file extension from content type.
   */
  private static getExtension(contentType: string): string {
    const map: Record<string, string> = {
      'application/pdf': 'pdf',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
      'text/csv': 'csv',
      'text/html': 'html',
    }
    return map[contentType] || 'pdf'
  }
}
