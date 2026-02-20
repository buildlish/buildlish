import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { ModelRegistry } from '../../model/registry'
import { DocumentContextBuilder } from '../../reporting/DocumentContextBuilder'
import { DocumentTemplateEngine } from '../../reporting/DocumentTemplateEngine'
import { DocumentPdfRenderer } from '../../reporting/renderers/DocumentPdfRenderer'
import { ApiValidationError } from '../../security/errors'
import type { DocumentTemplateDefinition, DocumentRenderOptions } from '../../reporting/document-types'

/**
 * List available document templates for a model.
 * GET /api/v1/:model/print-templates
 */
export async function handleListPrintTemplates(modelClass: typeof BaseModel, _req: Request) {
  const templateModel = ModelRegistry.get('report_templates')
  if (!templateModel) {
    return { data: [] }
  }

  const templates = await templateModel.findAll({
    where: { model: modelClass.getTableName() },
  } as any) as any[]

  const docTemplates = templates
    .filter((t: any) => t.definition?.type === 'document')
    .map((t: any) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      orientation: t.definition?.orientation || 'portrait',
    }))

  return { data: docTemplates }
}

/**
 * Print a record using a document template.
 * POST /api/v1/:model/print/:id
 * Body: { templateId?, paperSizeId?, options? }
 */
export async function handleDocumentPrint(modelClass: typeof BaseModel, req: Request) {
  const { id } = req.params
  const { templateId, paperSizeId, options = {} } = req.body || {}

  if (!id) {
    throw new ApiValidationError('Record ID is required')
  }

  // 1. Find the document template — by ID if provided, otherwise first match
  const templateModel = ModelRegistry.get('report_templates')
  if (!templateModel) {
    throw new ApiValidationError('Report template system not available')
  }

  let docTemplate: any

  if (templateId) {
    docTemplate = await templateModel.findById(templateId) as any
    if (!docTemplate || docTemplate.definition?.type !== 'document') {
      throw new ApiValidationError(`Document template '${templateId}' not found`)
    }
  } else {
    const templates = await templateModel.findAll({
      where: { model: modelClass.getTableName() },
    } as any) as any[]

    docTemplate = templates.find(
      (t: any) => t.definition?.type === 'document'
    )
  }

  if (!docTemplate) {
    throw new ApiValidationError(`No document template found for model '${modelClass.getTableName()}'`)
  }

  const templateDef = docTemplate.definition as DocumentTemplateDefinition

  // 2. Build data context
  const context = await DocumentContextBuilder.build(modelClass, id, templateDef)

  // 3. Resolve paper size
  const renderOptions: DocumentRenderOptions = { ...options }

  if (paperSizeId) {
    const paperSizeModel = ModelRegistry.get('paper_sizes')
    if (paperSizeModel) {
      const ps = await paperSizeModel.findById(paperSizeId) as any
      if (ps) {
        renderOptions.paperSize = { width: Number(ps.width), height: Number(ps.height) }
      }
    }
  } else if (docTemplate.paperSizeId) {
    const paperSizeModel = ModelRegistry.get('paper_sizes')
    if (paperSizeModel) {
      const ps = await paperSizeModel.findById(docTemplate.paperSizeId) as any
      if (ps) {
        renderOptions.paperSize = { width: Number(ps.width), height: Number(ps.height) }
      }
    }
  }

  // 4. Resolve placeholders in all sections
  const resolvedSections = DocumentTemplateEngine.resolveAllSections(
    templateDef.sections,
    context
  )

  // 5. Render PDF
  const buffer = await DocumentPdfRenderer.render(
    { ...templateDef, sections: resolvedSections },
    context,
    renderOptions
  )

  // 6. Return stream
  const docNumber = context.record.name || id
  const safeFilename = String(docNumber).replace(/[^a-zA-Z0-9_-]/g, '_')

  return {
    __stream: true,
    buffer,
    contentType: 'application/pdf',
    filename: `${safeFilename}.pdf`,
  }
}
