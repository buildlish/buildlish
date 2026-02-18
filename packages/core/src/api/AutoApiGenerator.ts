import { Express, Request, Response, NextFunction } from 'express'
import { BaseModel } from '../model/BaseModel'
import { ModelRegistry } from '../model/registry'
import { logger } from '../logger'

export interface ApiGeneratorOptions {
  prefix?: string
  enableCors?: boolean
  enableValidation?: boolean
  enableAuth?: boolean
  enablePagination?: boolean
  enableSorting?: boolean
  enableFiltering?: boolean
}

export class AutoApiGenerator {
  private static debug = process.env.NODE_ENV === 'development' || process.env.TEDRED_DEBUG === 'true'
  private static registeredApis: Map<string, any> = new Map()

  static async generateAllApis(app: Express, options: ApiGeneratorOptions = {}): Promise<void> {
    const defaultOptions: ApiGeneratorOptions = {
      prefix: '/api',
      enableCors: true,
      enableValidation: true,
      enableAuth: false,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
      ...options
    }

    if (this.debug) {
      logger.info('🚀 Starting automatic API generation...')
    }

    const models = ModelRegistry.getAllModels()

    for (const [modelName, modelClass] of models) {
      await this.generateModelApi(app, modelName, modelClass, defaultOptions)
    }

    if (this.debug) {
      logger.info(`✅ Generated APIs for ${models.size} models`)
      this.logGeneratedApis()
    }
  }

  private static async generateModelApi(
    app: Express,
    modelName: string,
    modelClass: typeof BaseModel,
    options: ApiGeneratorOptions
  ): Promise<void> {
    const endpoint = `${options.prefix}/${modelName.toLowerCase()}`
    const apiInfo = {
      model: modelName,
      endpoint,
      routes: [] as string[]
    }

    try {
      // GET /api/modelname - List all records with pagination, filtering, sorting
      app.get(endpoint, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleList(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`GET ${endpoint} - List all records`)

      // GET /api/modelname/count - Get total count
      app.get(`${endpoint}/count`, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleCount(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`GET ${endpoint}/count - Get count`)

      // GET /api/modelname/:id - Get single record by ID
      app.get(`${endpoint}/:id`, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleGetById(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`GET ${endpoint}/:id - Get by ID`)

      // POST /api/modelname - Create new record
      app.post(endpoint, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleCreate(modelClass, req, options)
          res.status(201).json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`POST ${endpoint} - Create record`)

      // PUT /api/modelname/:id - Update record by ID
      app.put(`${endpoint}/:id`, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleUpdate(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`PUT ${endpoint}/:id - Update record`)

      // PATCH /api/modelname/:id - Partial update record by ID
      app.patch(`${endpoint}/:id`, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handlePartialUpdate(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`PATCH ${endpoint}/:id - Partial update`)

      // DELETE /api/modelname/:id - Delete record by ID
      app.delete(`${endpoint}/:id`, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleDelete(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`DELETE ${endpoint}/:id - Delete record`)

      // POST /api/modelname/bulk - Bulk operations
      app.post(`${endpoint}/bulk`, async (req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await this.handleBulkOperation(modelClass, req, options)
          res.json(result)
        } catch (error) {
          this.handleError(error, res, next)
        }
      })
      apiInfo.routes.push(`POST ${endpoint}/bulk - Bulk operations`)

      this.registeredApis.set(modelName, apiInfo)

      if (this.debug) {
        logger.info(`📡 Generated API endpoints for ${modelName}`)
      }
    } catch (error) {
      logger.error(`❌ Failed to generate API for ${modelName}:`, error)
    }
  }

  private static async handleList(
    modelClass: typeof BaseModel,
    req: Request,
    options: ApiGeneratorOptions
  ): Promise<any> {
    const queryOptions: any = {}

    // Pagination
    if (options.enablePagination) {
      const page = parseInt(req.query.page as string) || 1
      const limit = parseInt(req.query.limit as string) || 20
      const offset = (page - 1) * limit

      queryOptions.limit = Math.min(limit, 100) // Max 100 records per request
      queryOptions.offset = offset
    }

    // Sorting
    if (options.enableSorting && req.query.sort) {
      const sortFields = (req.query.sort as string).split(',')
      queryOptions.orderBy = sortFields.map(field => {
        const isDesc = field.startsWith('-')
        const fieldName = isDesc ? field.slice(1) : field
        return {
          field: fieldName,
          direction: isDesc ? 'DESC' : 'ASC'
        }
      })
    }

    // Filtering
    if (options.enableFiltering) {
      const where: any = {}
      for (const [key, value] of Object.entries(req.query)) {
        if (!['page', 'limit', 'sort', 'fields'].includes(key)) {
          where[key] = value
        }
      }
      if (Object.keys(where).length > 0) {
        queryOptions.where = where
      }
    }

    // Field selection
    if (req.query.fields) {
      queryOptions.select = (req.query.fields as string).split(',')
    }

    const records = await modelClass.findAll(queryOptions)
    const total = options.enablePagination ? await modelClass.count(queryOptions.where || {}) : records.length

    return {
      success: true,
      data: records,
      meta: {
        total,
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 20,
        pages: options.enablePagination ? Math.ceil(total / (parseInt(req.query.limit as string) || 20)) : 1
      }
    }
  }

  private static async handleCount(
    modelClass: typeof BaseModel,
    req: Request,
    options: ApiGeneratorOptions
  ): Promise<any> {
    const where: any = {}

    if (options.enableFiltering) {
      for (const [key, value] of Object.entries(req.query)) {
        where[key] = value
      }
    }

    const count = await modelClass.count(where)

    return {
      success: true,
      data: { count }
    }
  }

  private static async handleGetById(
    modelClass: typeof BaseModel,
    req: Request,
    _options: ApiGeneratorOptions
  ): Promise<any> {
    const id = req.params.id

    if (!id) {
      throw new Error('ID parameter is required')
    }

    const record = await modelClass.findById(id)

    if (!record) {
      throw new Error('Record not found')
    }

    return {
      success: true,
      data: record
    }
  }

  private static async handleCreate(
    modelClass: typeof BaseModel,
    req: Request,
    options: ApiGeneratorOptions
  ): Promise<any> {
    const data = req.body

    if (!data || Object.keys(data).length === 0) {
      throw new Error('Request body is required')
    }

    // Basic validation
    if (options.enableValidation) {
      this.validateRequiredFields(modelClass, data)
    }

    const record = await modelClass.create(data)

    return {
      success: true,
      data: record,
      message: 'Record created successfully'
    }
  }

  private static async handleUpdate(
    modelClass: typeof BaseModel,
    req: Request,
    options: ApiGeneratorOptions
  ): Promise<any> {
    const id = req.params.id
    const data = req.body

    if (!id) {
      throw new Error('ID parameter is required')
    }

    if (!data || Object.keys(data).length === 0) {
      throw new Error('Request body is required')
    }

    // Check if record exists
    const existingRecord = await modelClass.findById(id)
    if (!existingRecord) {
      throw new Error('Record not found')
    }

    // Basic validation
    if (options.enableValidation) {
      this.validateRequiredFields(modelClass, data)
    }

    const record = await modelClass.update(id, data)

    return {
      success: true,
      data: record,
      message: 'Record updated successfully'
    }
  }

  private static async handlePartialUpdate(
    modelClass: typeof BaseModel,
    req: Request,
    _options: ApiGeneratorOptions
  ): Promise<any> {
    const id = req.params.id
    const data = req.body

    if (!id) {
      throw new Error('ID parameter is required')
    }

    if (!data || Object.keys(data).length === 0) {
      throw new Error('Request body is required')
    }

    // Check if record exists
    const existingRecord = await modelClass.findById(id)
    if (!existingRecord) {
      throw new Error('Record not found')
    }

    const record = await modelClass.update(id, data)

    return {
      success: true,
      data: record,
      message: 'Record updated successfully'
    }
  }

  private static async handleDelete(
    modelClass: typeof BaseModel,
    req: Request,
    _options: ApiGeneratorOptions
  ): Promise<any> {
    const id = req.params.id

    if (!id) {
      throw new Error('ID parameter is required')
    }

    // Check if record exists
    const existingRecord = await modelClass.findById(id)
    if (!existingRecord) {
      throw new Error('Record not found')
    }

    await modelClass.delete(id)

    return {
      success: true,
      message: 'Record deleted successfully'
    }
  }

  private static async handleBulkOperation(
    modelClass: typeof BaseModel,
    req: Request,
    options: ApiGeneratorOptions
  ): Promise<any> {
    const { operation, data } = req.body

    if (!operation) {
      throw new Error('Operation type is required')
    }

    if (!data || !Array.isArray(data)) {
      throw new Error('Data array is required')
    }

    let results: any[] = []
    let errors: any[] = []

    switch (operation) {
      case 'create':
        for (const item of data) {
          try {
            if (options.enableValidation) {
              this.validateRequiredFields(modelClass, item)
            }
            const record = await modelClass.create(item)
            results.push(record)
          } catch (error) {
            errors.push({ data: item, error: (error as Error).message })
          }
        }
        break

      case 'update':
        for (const item of data) {
          try {
            if (!item.id) {
              throw new Error('ID is required for update operations')
            }
            const record = await modelClass.update(item.id, item)
            results.push(record)
          } catch (error) {
            errors.push({ data: item, error: (error as Error).message })
          }
        }
        break

      case 'delete':
        for (const item of data) {
          try {
            const id = typeof item === 'string' ? item : item.id
            if (!id) {
              throw new Error('ID is required for delete operations')
            }
            await modelClass.delete(id)
            results.push({ id, deleted: true })
          } catch (error) {
            errors.push({ data: item, error: (error as Error).message })
          }
        }
        break

      default:
        throw new Error(`Unsupported bulk operation: ${operation}`)
    }

    return {
      success: errors.length === 0,
      data: results,
      errors: errors.length > 0 ? errors : undefined,
      message: `Bulk ${operation} completed. ${results.length} successful, ${errors.length} failed.`
    }
  }

  private static validateRequiredFields(modelClass: typeof BaseModel, data: any): void {
    const schema = modelClass.schema

    for (const [fieldName, fieldDef] of Object.entries(schema) as [string, any][]) {
      if (fieldDef.required && (data[fieldName] === undefined || data[fieldName] === null || data[fieldName] === '')) {
        throw new Error(`Required field '${fieldName}' is missing`)
      }
    }
  }

  private static handleError(error: any, res: Response, _next: NextFunction): void {
    logger.error('API Error:', error)

    const statusCode = error.statusCode || 500
    const message = error.message || 'Internal server error'

    res.status(statusCode).json({
      success: false,
      error: message,
      ...(this.debug && { stack: error.stack })
    })
  }

  private static logGeneratedApis(): void {
    logger.info('📋 Generated API Summary:')
    for (const [modelName, apiInfo] of this.registeredApis) {
      logger.info(`   ${modelName}:`)
      apiInfo.routes.forEach((route: string) => {
        logger.info(`     ${route}`)
      })
    }
  }

  static getRegisteredApis(): Map<string, any> {
    return this.registeredApis
  }

  static getApiDocumentation(): any {
    const documentation = {
      title: 'Auto-Generated REST APIs',
      description: 'Automatically generated REST APIs from model definitions',
      version: '1.0.0',
      models: {} as Record<string, any>
    }

    for (const [modelName, apiInfo] of this.registeredApis) {
      documentation.models[modelName] = {
        endpoint: apiInfo.endpoint,
        routes: apiInfo.routes,
        description: `Auto-generated REST API for ${modelName} model`
      }
    }

    return documentation
  }
}