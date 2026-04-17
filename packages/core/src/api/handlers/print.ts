import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { PrintService } from '../../reporting/PrintService'
import { ApiValidationError } from '../../security/errors'

/**
 * List available print templates for a model.
 * GET /api/v1/:model/print-templates
 */
export async function handleListPrintTemplates(modelClass: typeof BaseModel, _req: Request) {
  const templates = await PrintService.getTemplates(modelClass.getTableName())
  return { data: templates }
}

/**
 * Print a single record using a template.
 * POST /api/v1/:model/print/:id
 * Body: { templateId?, paperSizeId?, options? }
 */
export async function handleDocumentPrint(modelClass: typeof BaseModel, req: Request) {
  const { id } = req.params
  if (!id) throw new ApiValidationError('Record ID is required')

  const { templateId, paperSizeId, options = {} } = req.body || {}

  const result = await PrintService.render(modelClass, id, {
    templateId,
    options: { ...options, paperSizeId },
  })

  return {
    __stream: true,
    buffer: result.buffer,
    contentType: result.contentType,
    filename: result.filename,
  }
}

/**
 * Batch print multiple records into one document.
 * POST /api/v1/:model/print-batch
 * Body: { recordIds: string[], templateId?, options? }
 */
export async function handleBatchPrint(modelClass: typeof BaseModel, req: Request) {
  const { recordIds, templateId, options = {} } = req.body || {}

  if (!Array.isArray(recordIds) || recordIds.length === 0) {
    throw new ApiValidationError('recordIds array is required')
  }

  const result = await PrintService.renderBatch(modelClass, recordIds, {
    templateId,
    options,
  })

  return {
    __stream: true,
    buffer: result.buffer,
    contentType: result.contentType,
    filename: result.filename,
  }
}

/**
 * Preview a template with real or sample data (template doesn't need to be saved).
 * POST /api/v1/:model/print-preview
 * Body: { template: any, recordId?: string, options? }
 */
export async function handlePrintPreview(modelClass: typeof BaseModel, req: Request) {
  const { template, recordId, options = {} } = req.body || {}

  if (!template) {
    throw new ApiValidationError('template definition is required')
  }

  const result = await PrintService.preview(modelClass, {
    template,
    recordId,
    options,
  })

  return {
    __stream: true,
    buffer: result.buffer,
    contentType: result.contentType,
    filename: result.filename,
  }
}
