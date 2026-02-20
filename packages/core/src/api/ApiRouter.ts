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
import { handleOnchange } from './handlers/onchange'
import { handleReportExecute, handleReportExport, handleListExport } from './handlers/report'
import { handleImportPreview, handleImportExecute } from './handlers/import'
import { handleDocumentPrint, handleListPrintTemplates } from './handlers/print'
import { apiAuthenticate } from './middleware/apiAuth'
import multer from 'multer'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } })
import { apiVersionHeader } from './middleware/apiVersion'
import { apiErrorHandler, asyncHandler } from './middleware/apiError'
import type { ApiOptions } from './types'
import { DEFAULT_API_OPTIONS } from './types'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export class ApiRouter {
  private static debug = process.env.NODE_ENV === 'development' || process.env.TEDRED_DEBUG === 'true'
  private static registeredApis: Map<string, any> = new Map()

  /**
   * Mount all model CRUD routes on the Express app.
   */
  static async mount(app: Express, options: Partial<ApiOptions> = {}): Promise<void> {
    const opts: ApiOptions = { ...DEFAULT_API_OPTIONS, ...options }

    if (this.debug) {
      logger.info('Starting API route generation...')
    }

    // Global API version header
    app.use(opts.prefix, apiVersionHeader)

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
          res.json(result)
        })
      )
      apiInfo.routes.push(`GET ${endpoint}`)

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
        asyncHandler(async (_req: Request, res: Response) => {
          const result = await handleListActions(modelClass)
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

      // GET /api/v1/modelname/:id — Get by ID
      app.get(
        `${endpoint}/:id`,
        ...authMiddleware,
        asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
          if (!req.params.id || !UUID_REGEX.test(req.params.id)) {
            return next()
          }
          const result = await handleGetById(modelClass, req)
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

      this.registeredApis.set(modelName, apiInfo)

      if (this.debug) {
        logger.info(`  Mounted API: ${modelName} → ${endpoint}`)
      }
    } catch (error) {
      logger.error(`Failed to mount API for ${modelName}:`, error)
    }
  }

  static getRegisteredApis(): Map<string, any> {
    return this.registeredApis
  }

  static getApiDocumentation(): any {
    const documentation = {
      title: 'Tedred ERP REST API',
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
