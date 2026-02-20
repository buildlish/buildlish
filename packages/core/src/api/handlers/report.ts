import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { ModelRegistry } from '../../model/registry'
import { ReportEngine } from '../../reporting/ReportEngine'
import { PdfRenderer } from '../../reporting/renderers/PdfRenderer'
import { ExcelRenderer } from '../../reporting/renderers/ExcelRenderer'
import { CsvRenderer } from '../../reporting/renderers/CsvRenderer'
import { ApiValidationError } from '../../security/errors'
import type { ReportDefinition, ExportFormat, ReportResult, ReportRenderOptions } from '../../reporting/types'

/**
 * Execute a report and return JSON results.
 * POST /api/v1/:model/report/execute
 * Body: { definition?: ReportDefinition, templateId?: string, filters?: Record<string, any> }
 */
export async function handleReportExecute(modelClass: typeof BaseModel, req: Request) {
  const { definition, templateId, filters = {} } = req.body || {}

  let reportDef: ReportDefinition

  if (templateId) {
    const templateModel = ModelRegistry.get('report_templates')
    if (!templateModel) {
      throw new ApiValidationError('Report template system not available')
    }
    const template = await templateModel.findById(templateId)
    if (!template) {
      throw new ApiValidationError(`Report template '${templateId}' not found`)
    }
    reportDef = (template as any).definition as ReportDefinition
  } else if (definition) {
    reportDef = definition as ReportDefinition
  } else {
    throw new ApiValidationError('Either definition or templateId is required')
  }

  // Ensure model matches the route
  if (!reportDef.model) {
    reportDef.model = modelClass.getTableName()
  }

  const result = await ReportEngine.execute(reportDef, filters)

  return {
    success: true,
    data: result,
  }
}

/**
 * Execute a report and export as PDF/Excel/CSV.
 * POST /api/v1/:model/report/export
 * Body: { definition?: ReportDefinition, templateId?: string, filters?, format: ExportFormat, options?: ReportRenderOptions }
 */
export async function handleReportExport(modelClass: typeof BaseModel, req: Request) {
  const { definition, templateId, filters = {}, format, options: renderOptions = {} } = req.body || {}

  if (!format || !['pdf', 'xlsx', 'csv'].includes(format)) {
    throw new ApiValidationError('format must be one of: pdf, xlsx, csv')
  }

  let reportDef: ReportDefinition

  if (templateId) {
    const templateModel = ModelRegistry.get('report_templates')
    if (!templateModel) {
      throw new ApiValidationError('Report template system not available')
    }
    const template = await templateModel.findById(templateId)
    if (!template) {
      throw new ApiValidationError(`Report template '${templateId}' not found`)
    }
    reportDef = (template as any).definition as ReportDefinition
    if (!renderOptions.title) {
      renderOptions.title = (template as any).name
    }
  } else if (definition) {
    reportDef = definition as ReportDefinition
  } else {
    throw new ApiValidationError('Either definition or templateId is required')
  }

  if (!reportDef.model) {
    reportDef.model = modelClass.getTableName()
  }

  // Resolve paper size if provided
  if (req.body?.paperSizeId) {
    const paperSizeModel = ModelRegistry.get('paper_sizes')
    if (paperSizeModel) {
      const ps = await paperSizeModel.findById(req.body.paperSizeId)
      if (ps) {
        renderOptions.paperSize = { width: Number((ps as any).width), height: Number((ps as any).height) }
      }
    }
  }

  const result = await ReportEngine.execute(reportDef, filters)

  return renderAndRespond(result, format as ExportFormat, renderOptions)
}

/**
 * Simple list export — export current ListView data as PDF/Excel/CSV.
 * POST /api/v1/:model/export
 * Body: { fields?: { field, label }[], filters?, format: ExportFormat, ids?: string[] }
 */
export async function handleListExport(modelClass: typeof BaseModel, req: Request) {
  const { fields, filters = {}, format, ids } = req.body || {}

  if (!format || !['pdf', 'xlsx', 'csv'].includes(format)) {
    throw new ApiValidationError('format must be one of: pdf, xlsx, csv')
  }

  // Build a simple report definition from list fields
  const schema = modelClass.schema || {}

  // Field types that don't exist as real DB columns
  const NON_COLUMN_TYPES = new Set(['one2many', 'many2many'])

  const rawFields = fields || Object.keys(schema).slice(0, 10)
  const columns = rawFields
    .map((f: any) => {
      if (typeof f === 'string') {
        return { field: f, label: f, format: 'string' as const }
      }
      return { field: f.field, label: f.label || f.field, format: f.format || 'string' }
    })
    .filter((col: any) => {
      const fieldDef = schema[col.field]
      if (!fieldDef) return false // not in schema = not a real DB column
      if (NON_COLUMN_TYPES.has(fieldDef.type)) return false
      if (fieldDef.virtual) return false
      return true
    })

  // Parse domain conditions and regular filters into proper where clauses
  const where: Record<string, any> = {}

  // Domain is an array of [field, operator, value] tuples from view filters
  if (filters.domain && Array.isArray(filters.domain)) {
    for (const condition of filters.domain) {
      if (Array.isArray(condition) && condition.length === 3) {
        const [field, operator, value] = condition
        if (operator === '=' || operator === 'is') {
          where[field] = value
        } else if (operator === 'in' && Array.isArray(value)) {
          where[field] = value
        }
        // Other operators (!=, >, <, etc.) not yet supported by BaseModel.findAll
      }
    }
  }

  // Pass other filters that are actual column values (skip meta keys)
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'domain' || key === 'search') continue
    if (value !== undefined && value !== null && value !== '' && !where[key]) {
      where[key] = value
    }
  }

  if (ids && Array.isArray(ids) && ids.length > 0) {
    where.id = ids
  }

  const reportDef: ReportDefinition = {
    model: modelClass.getTableName(),
    columns,
    domain: where,
  }

  const result = await ReportEngine.execute(reportDef, {})
  const modelName = modelClass.getTableName()
  const renderOptions: ReportRenderOptions = { title: `${modelName} Export` }

  // Resolve paper size if provided
  if (req.body?.paperSizeId) {
    const paperSizeModel = ModelRegistry.get('paper_sizes')
    if (paperSizeModel) {
      const ps = await paperSizeModel.findById(req.body.paperSizeId)
      if (ps) {
        renderOptions.paperSize = { width: Number((ps as any).width), height: Number((ps as any).height) }
      }
    }
  }

  return renderAndRespond(result, format as ExportFormat, renderOptions)
}

/**
 * Render result to the requested format and return { buffer, contentType, filename }.
 */
async function renderAndRespond(
  result: ReportResult,
  format: ExportFormat,
  options: ReportRenderOptions
) {
  const title = options.title || 'Report'
  const safeTitle = title.replace(/[^a-zA-Z0-9_-]/g, '_')
  const timestamp = new Date().toISOString().split('T')[0]

  switch (format) {
    case 'pdf': {
      const buffer = await PdfRenderer.render(result, options)
      return {
        __stream: true,
        buffer,
        contentType: 'application/pdf',
        filename: `${safeTitle}_${timestamp}.pdf`,
      }
    }
    case 'xlsx': {
      const buffer = await ExcelRenderer.render(result, options)
      return {
        __stream: true,
        buffer,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${safeTitle}_${timestamp}.xlsx`,
      }
    }
    case 'csv': {
      const csvString = await CsvRenderer.render(result)
      return {
        __stream: true,
        buffer: Buffer.from(csvString, 'utf-8'),
        contentType: 'text/csv',
        filename: `${safeTitle}_${timestamp}.csv`,
      }
    }
  }
}
