import { Express, Request, Response, NextFunction } from 'express'
import { BaseModel } from '../model/BaseModel'
import { ModelRegistry } from '../model/registry'
import { logger } from '../logger'
import { handleList } from './handlers/list'
import { handleGetById } from './handlers/get'
import { handleCreate } from './handlers/create'
import { handleUpdate, handlePartialUpdate } from './handlers/update'
import { handleDelete } from './handlers/delete'
import { handleBulkOperation } from './handlers/bulk'
import { handleCount } from './handlers/count'
import { handleAction, handleListActions } from './handlers/action'
import { handleGetContext, handleGetContextSummary } from './handlers/context'
import { handleGetWorkflow } from './handlers/workflow'
import { handleOnchange } from './handlers/onchange'
import { handleAggregate } from './handlers/aggregate'
import { handleSearch } from './handlers/search'
import { handleReportExecute, handleReportExport, handleListExport } from './handlers/report'
import { handleImportPreview, handleImportExecute } from './handlers/import'
import { handleDocumentPrint, handleListPrintTemplates, handleBatchPrint, handlePrintPreview } from './handlers/print'
import { handleAttachmentUpload, handleAttachmentDownload, handleAttachmentList, handleAttachmentDelete, handleAttachmentGet, handleAttachmentSignedUrl, attachmentDownloadAuth } from './handlers/attachment'
import { handleBatch } from './handlers/batch'
import { handleRpc, listRpcMethods } from './handlers/rpc'
import { handleSSEStream, getSSEClients } from './handlers/sse'
import { registerBuiltInRenderers } from '../reporting/renderers/registrations'
import { apiAuthenticate } from './middleware/apiAuth'
import multer from 'multer'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } })
import { apiVersionHeader } from './middleware/apiVersion'
import { apiErrorHandler, asyncHandler } from './middleware/apiError'
import type { ApiOptions } from './types'
import { DEFAULT_API_OPTIONS } from './types'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Strip password-type field values from API response data so hashes never leak */
function stripPasswordFields(modelClass: typeof BaseModel, data: any): any {
  if (!data) return data
  const schema = modelClass.schema || {}
  const pwFields: string[] = []
  for (const [name, def] of Object.entries(schema)) {
    if ((def as any).type === 'password') pwFields.push(name)
  }
  if (pwFields.length === 0) return data

  const strip = (record: any) => {
    if (!record || typeof record !== 'object') return record
    for (const f of pwFields) {
      if (f in record) record[f] = '********'
    }
    return record
  }

  if (Array.isArray(data)) return data.map(strip)
  return strip(data)
}

export class ApiRouter {
  private static debug = process.env.NODE_ENV === 'development' || process.env.BUILDLISH_DEBUG === 'true'
  private static registeredApis: Map<string, any> = new Map()

  /**
   * Mount all model CRUD routes on the Express app.
   */
  static async mount(app: Express, options: Partial<ApiOptions> = {}): Promise<void> {
    const opts: ApiOptions = { ...DEFAULT_API_OPTIONS, ...options }

    if (this.debug) {
      logger.info('Starting API route generation...')
    }

    // Register built-in print renderers (idempotent — safe to call multiple times)
    registerBuiltInRenderers()

    // Global API version header
    app.use(opts.prefix, apiVersionHeader)

    // Mount attachment routes before model routes (dedicated endpoints)
    this.mountAttachmentRoutes(app, opts)

    // Mount protocol endpoints (batch, rpc, sse)
    this.mountProtocolRoutes(app, opts)

    const models = ModelRegistry.getAllModels()

    for (const [modelName, modelClass] of models) {
      this.mountModelRoutes(app, modelName, modelClass, opts)
    }

    // Error handler for all API routes
    app.use(opts.prefix, apiErrorHandler)

    if (this.debug) {
      logger.info(`Generated API routes for ${models.size} models under ${opts.prefix}`)
      this.logRegisteredApis()
    }
  }

  /**
   * Mount CRUD routes for a single model.
   */
  private static mountModelRoutes(
    app: Express,
    modelName: string,
    modelClass: typeof BaseModel,
    options: ApiOptions
  ): void {
    const endpoint = `${options.prefix}/${modelName.toLowerCase()}`
    const authMiddleware: any[] = options.enableAuth ? [apiAuthenticate] : []
    const apiInfo = { model: modelName, endpoint, routes: [] as string[] }

    try {
      // GET /api/v1/modelname — List
      app.get(
        endpoint,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleList(modelClass, req, options)
          if (result.data) stripPasswordFields(modelClass, result.data)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}`)

      // GET /api/v1/modelname/schema — Model field definitions. Now
      // includes enum values, reference table, length, default, AI
      // metadata, and computed/virtual flags so clients (report
      // designer, AI dashboard auto-builder) can make smart layout
      // decisions without a second round-trip.
      app.get(
        `${endpoint}/schema`,
        ...authMiddleware,
        asyncHandler(async (_req: Request, res: Response) => {
          const schema = modelClass.schema || {}
          const fields: Record<string, any> = {}
          for (const [name, def] of Object.entries(schema)) {
            const d = def as any
            fields[name] = {
              type: d.type,
              string: d.string || name,
              required: !!d.required,
              unique: !!d.unique,
              primary: !!d.primary,
              relation: d.relation,
              reference: d.reference,        // { table, field, onDelete }
              enum: d.enum,                  // string[]
              selection: d.selection,        // [value, label][]
              length: d.length,
              default: d.default,
              translate: !!d.translate,
              computed: !!d.compute || !!d.virtual,
              ai: d.ai,                      // { description, role, examples, danger }
            }
          }
          res.json({
            model: modelName,
            // Top-level AI metadata + display hints for the model itself.
            ai: (modelClass as any).ai,
            nameField: ((modelClass as any).ai?.nameField) || 'name',
            fields,
          })
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/schema`)

      // GET /api/v1/modelname/count — Count
      app.get(
        `${endpoint}/count`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleCount(modelClass, req, options)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/count`)

      // GET /api/v1/modelname/actions — List available server actions
      app.get(
        `${endpoint}/actions`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleListActions(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/actions`)

      // POST /api/v1/modelname/action/:method — Execute a server action
      app.post(
        `${endpoint}/action/:method`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleAction(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/action/:method`)

      // GET /api/v1/modelname/context/:id — Cross-module context for a record
      app.get(
        `${endpoint}/context/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleGetContext(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/context/:id`)

      // GET /api/v1/modelname/context/:id/summary — Lightweight context summary (counts only)
      app.get(
        `${endpoint}/context/:id/summary`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleGetContextSummary(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/context/:id/summary`)

      // GET /api/v1/modelname/workflow/:id — Get workflow state + available transitions
      app.get(
        `${endpoint}/workflow/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleGetWorkflow(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/workflow/:id`)

      // POST /api/v1/modelname/onchange — Execute onchange handlers
      app.post(
        `${endpoint}/onchange`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleOnchange(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/onchange`)

      // POST /api/v1/modelname/aggregate — Aggregate data
      app.post(
        `${endpoint}/aggregate`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleAggregate(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/aggregate`)

      // POST /api/v1/modelname/search — Advanced server-side search
      app.post(
        `${endpoint}/search`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleSearch(modelClass, req, options)
          if (result.data) stripPasswordFields(modelClass, result.data)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/search`)

      // GET /api/v1/modelname/:id — Get by ID
      app.get(
        `${endpoint}/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
          if (!req.params.id || !UUID_REGEX.test(req.params.id)) {
            return next()
          }
          const result = await handleGetById(modelClass, req)
          if (result.data) stripPasswordFields(modelClass, result.data)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/:id`)

      // POST /api/v1/modelname — Create
      app.post(
        endpoint,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleCreate(modelClass, req, options)
          if (result.data) stripPasswordFields(modelClass, result.data)
          res.status(201).json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}`)

      // PUT /api/v1/modelname/:id — Full update
      app.put(
        `${endpoint}/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
          if (!req.params.id || !UUID_REGEX.test(req.params.id)) return next()
          const result = await handleUpdate(modelClass, req, options)
          if (result.data) stripPasswordFields(modelClass, result.data)
          res.json(result)
        })
      )
      apiInfo.routes.push(`PUT ${endpoint}/:id`)

      // PATCH /api/v1/modelname/:id — Partial update
      app.patch(
        `${endpoint}/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
          if (!req.params.id || !UUID_REGEX.test(req.params.id)) return next()
          const result = await handlePartialUpdate(modelClass, req)
          if (result.data) stripPasswordFields(modelClass, result.data)
          res.json(result)
        })
      )
      apiInfo.routes.push(`PATCH ${endpoint}/:id`)

      // DELETE /api/v1/modelname/:id — Delete
      app.delete(
        `${endpoint}/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
          if (!req.params.id || !UUID_REGEX.test(req.params.id)) return next()
          const result = await handleDelete(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`DELETE ${endpoint}/:id`)

      // POST /api/v1/modelname/bulk — Bulk operations
      app.post(
        `${endpoint}/bulk`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleBulkOperation(modelClass, req, options)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/bulk`)

      // POST /api/v1/modelname/import/preview — Preview import file
      app.post(
        `${endpoint}/import/preview`,
        ...authMiddleware,
        upload.single('file'),
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleImportPreview(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/import/preview`)

      // POST /api/v1/modelname/import/execute — Execute import
      app.post(
        `${endpoint}/import/execute`,
        ...authMiddleware,
        upload.single('file'),
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleImportExecute(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/import/execute`)

      // POST /api/v1/modelname/report/execute — Execute a report
      app.post(
        `${endpoint}/report/execute`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleReportExecute(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/report/execute`)

      // POST /api/v1/modelname/report/export — Export a report as PDF/Excel/CSV
      app.post(
        `${endpoint}/report/export`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleReportExport(modelClass, req)
          if (result.__stream) {
            res.setHeader('Content-Type', result.contentType)
            res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
            res.send(result.buffer)
          } else {
            res.json(result)
          }
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/report/export`)

      // POST /api/v1/modelname/export — Simple list export
      app.post(
        `${endpoint}/export`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleListExport(modelClass, req)
          if (result.__stream) {
            res.setHeader('Content-Type', result.contentType)
            res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
            res.send(result.buffer)
          } else {
            res.json(result)
          }
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/export`)

      // GET /api/v1/modelname/print-templates — List document templates
      app.get(
        `${endpoint}/print-templates`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleListPrintTemplates(modelClass, req)
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}/print-templates`)

      // POST /api/v1/modelname/print/:id — Document template print
      app.post(
        `${endpoint}/print/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleDocumentPrint(modelClass, req)
          if (result.__stream) {
            res.setHeader('Content-Type', result.contentType)
            res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
            res.send(result.buffer)
          } else {
            res.json(result)
          }
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/print/:id`)

      // POST /api/v1/modelname/print-batch — Batch print multiple records
      app.post(
        `${endpoint}/print-batch`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handleBatchPrint(modelClass, req)
          if (result.__stream) {
            res.setHeader('Content-Type', result.contentType)
            res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
            res.send(result.buffer)
          } else {
            res.json(result)
          }
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/print-batch`)

      // POST /api/v1/modelname/print-preview — Preview template with real/sample data
      app.post(
        `${endpoint}/print-preview`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response) => {
          const result = await handlePrintPreview(modelClass, req)
          if (result.__stream) {
            res.setHeader('Content-Type', result.contentType)
            res.setHeader('Content-Disposition', `inline; filename="${result.filename}"`)
            res.send(result.buffer)
          } else {
            res.json(result)
          }
        })
      )
      apiInfo.routes.push(`POST ${endpoint}/print-preview`)

      this.registeredApis.set(modelName, apiInfo)

      if (this.debug) {
        logger.info(`  Mounted API: ${modelName} → ${endpoint}`)
      }
    } catch (error) {
      logger.error(`Failed to mount API for ${modelName}:`, error)
    }
  }

  /**
   * Mount dedicated attachment upload/download routes.
   * These are separate from the generic model CRUD because they need multer middleware.
   */
  private static mountAttachmentRoutes(app: Express, options: ApiOptions): void {
    const prefix = `${options.prefix}/attachments`
    const authMiddleware: any[] = options.enableAuth ? [apiAuthenticate] : []

    // POST /api/v1/attachments/upload — Upload a file
    app.post(
      `${prefix}/upload`,
      ...authMiddleware,
      upload.single('file'),
      asyncHandler(async (req: Request, res: Response) => {
        await handleAttachmentUpload(req, res)
      })
    )

    // GET /api/v1/attachments/:id/download — Download file content
    // Uses attachmentDownloadAuth instead of the global apiAuthenticate so
    // signed-URL requests (?exp&sig) are accepted without an Authorization
    // header. Bearer JWT requests still work via the same middleware's
    // fallback path.
    app.get(
      `${prefix}/:id/download`,
      attachmentDownloadAuth,
      asyncHandler(async (req: Request, res: Response) => {
        await handleAttachmentDownload(req, res)
      })
    )

    // GET /api/v1/attachments/:id/url — Issue a signed download URL
    app.get(
      `${prefix}/:id/url`,
      ...authMiddleware,
      asyncHandler(async (req: Request, res: Response) => {
        await handleAttachmentSignedUrl(req, res)
      })
    )

    // GET /api/v1/attachments/:id/meta — Get attachment metadata
    app.get(
      `${prefix}/:id/meta`,
      ...authMiddleware,
      asyncHandler(async (req: Request, res: Response) => {
        await handleAttachmentGet(req, res)
      })
    )

    // DELETE /api/v1/attachments/:id — Delete attachment
    app.delete(
      `${prefix}/:id`,
      ...authMiddleware,
      asyncHandler(async (req: Request, res: Response) => {
        await handleAttachmentDelete(req, res)
      })
    )

    // GET /api/v1/attachments — List attachments (with optional filters)
    app.get(
      prefix,
      ...authMiddleware,
      asyncHandler(async (req: Request, res: Response) => {
        await handleAttachmentList(req, res)
      })
    )

    if (this.debug) {
      logger.info('  Mounted attachment routes: upload, download, meta, delete, list')
    }
  }

  /**
   * Mount protocol endpoints: Batch API, JSON-RPC 2.0, Server-Sent Events.
   */
  private static mountProtocolRoutes(app: Express, options: ApiOptions): void {
    const authMiddleware: any[] = options.enableAuth ? [apiAuthenticate] : []

    // ── Batch API ────────────────────────────────
    app.post(
      `${options.prefix}/batch`,
      ...authMiddleware,
      asyncHandler(async (req: Request, res: Response) => {
        const result = await handleBatch(req, options)
        res.json(result)
      })
    )

    // ── JSON-RPC 2.0 ────────────────────────────
    app.post(
      `${options.prefix}/rpc`,
      ...authMiddleware,
      asyncHandler(async (req: Request, res: Response) => {
        const result = await handleRpc(req, options)
        res.json(result)
      })
    )

    app.get(
      `${options.prefix}/rpc/methods`,
      ...authMiddleware,
      asyncHandler(async (_req: Request, res: Response) => {
        res.json({ success: true, data: listRpcMethods() })
      })
    )

    // ── Server-Sent Events ──────────────────────
    app.get(
      `${options.prefix}/events/stream`,
      (req: Request, res: Response) => {
        handleSSEStream(req, res)
      }
    )

    app.get(
      `${options.prefix}/events/clients`,
      ...authMiddleware,
      asyncHandler(async (_req: Request, res: Response) => {
        res.json({ success: true, data: getSSEClients(), count: getSSEClients().length })
      })
    )

    if (this.debug) {
      logger.info('  Mounted protocol routes: batch, rpc, sse')
    }
  }

  static getRegisteredApis(): Map<string, any> {
    return this.registeredApis
  }

  static getApiDocumentation(): any {
    const documentation = {
      title: 'Buildlish REST API',
      description: 'Auto-generated REST APIs from model definitions',
      version: '1.0.0',
      basePath: '/api/v1',
      models: {} as Record<string, any>,
    }

    for (const [modelName, apiInfo] of this.registeredApis) {
      documentation.models[modelName] = {
        endpoint: apiInfo.endpoint,
        routes: apiInfo.routes,
      }
    }

    return documentation
  }

  private static logRegisteredApis(): void {
    logger.info('API Route Summary:')
    for (const [modelName, apiInfo] of this.registeredApis) {
      logger.info(`  ${modelName}: ${apiInfo.routes.length} routes → ${apiInfo.endpoint}`)
    }
  }
}
