import { Router, Request, Response } from 'express'
import { logger, db, ModelRegistry } from '@buildlish/core'
import { ApiInferencer } from '../services/ApiInferencer'
import type { InferredModel } from '../services/ApiInferencer'
import { z } from 'zod'

const router = Router()

// ── Schemas ──────────────────────────────────────────────────────────

const discoverSchema = z.object({
  baseUrl: z.string().url('baseUrl must be a valid URL'),
  headers: z.record(z.string()).optional(),
  authType: z.enum(['none', 'bearer_token', 'basic', 'api_key']).optional(),
  token: z.string().optional(),
  apiKey: z.string().optional(),
  apiKeyHeader: z.string().optional(),
})

const inferSchema = z.object({
  baseUrl: z.string().url('baseUrl must be a valid URL'),
  endpoints: z.array(z.string()).min(1, 'At least one endpoint is required'),
  headers: z.record(z.string()).optional(),
  authType: z.enum(['none', 'bearer_token', 'basic', 'api_key']).optional(),
  token: z.string().optional(),
  apiKey: z.string().optional(),
  apiKeyHeader: z.string().optional(),
})

const createModelsSchema = z.object({
  models: z.array(z.object({
    name: z.string(),
    tableName: z.string(),
    endpoint: z.string(),
    fields: z.array(z.object({
      name: z.string(),
      type: z.string(),
      required: z.boolean(),
      label: z.string(),
      reference: z.string().optional(),
      enum: z.array(z.string()).optional(),
      sample: z.any().optional(),
    })),
    sampleData: z.array(z.any()).optional().default([]),
    relationships: z.array(z.object({
      field: z.string(),
      targetModel: z.string(),
      type: z.enum(['many2one', 'one2many']),
    })).optional().default([]),
  })),
  integrationId: z.string().uuid().optional(),
  createViews: z.boolean().default(true),
})

const proxySchema = z.object({
  integrationCode: z.string().min(1, 'integrationCode is required'),
  endpoint: z.string().min(1, 'endpoint is required'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
  params: z.record(z.any()).optional(),
  body: z.any().optional(),
  headers: z.record(z.string()).optional(),
})

// ── POST /api/admin/inferencer/discover ──────────────────────────────

/**
 * Discover available endpoints on an external API.
 * Tries OpenAPI spec first, then probes common REST resource names.
 */
router.post('/discover', async (req: Request, res: Response) => {
  try {
    const data = discoverSchema.parse(req.body)

    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Buildlish-Inferencer/1.0',
      ...data.headers,
    }

    // Apply auth to discovery headers
    if (data.authType === 'bearer_token' && data.token) {
      headers['Authorization'] = `Bearer ${data.token}`
    } else if (data.authType === 'basic' && data.token) {
      headers['Authorization'] = `Basic ${data.token}`
    } else if (data.authType === 'api_key' && data.apiKey) {
      headers[data.apiKeyHeader || 'X-API-Key'] = data.apiKey
    }

    const endpoints = await ApiInferencer.discoverEndpoints(data.baseUrl, headers)

    return res.json({
      success: true,
      data: {
        baseUrl: data.baseUrl,
        endpoints,
        count: endpoints.length,
      },
    })
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: error.errors },
      })
    }
    logger.error('Inferencer discover failed', { error: error.message })
    return res.status(500).json({
      success: false,
      error: { code: 'DISCOVER_FAILED', message: error.message },
    })
  }
})

// ── POST /api/admin/inferencer/infer ─────────────────────────────────

/**
 * Infer models from external API endpoints.
 * Fetches sample data, analyzes field types, detects relationships.
 */
router.post('/infer', async (req: Request, res: Response) => {
  try {
    const data = inferSchema.parse(req.body)

    const result = await ApiInferencer.inferFromRest({
      baseUrl: data.baseUrl,
      endpoints: data.endpoints,
      headers: data.headers,
      authType: data.authType,
      token: data.token,
      apiKey: data.apiKey,
      apiKeyHeader: data.apiKeyHeader,
    })

    return res.json({
      success: true,
      data: result,
    })
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: error.errors },
      })
    }
    logger.error('Inferencer infer failed', { error: error.message })
    return res.status(500).json({
      success: false,
      error: { code: 'INFERENCE_FAILED', message: error.message },
    })
  }
})

// ── POST /api/admin/inferencer/create-models ─────────────────────────

/**
 * Create Maker models from inferred schemas.
 * For each model: creates a MakerModel with the inferred fields, and optionally
 * generates list/form views via MakerViewBuilder.
 */
router.post('/create-models', async (req: Request, res: Response) => {
  try {
    const data = createModelsSchema.parse(req.body)
    const createdIds: Array<{ name: string; id: string; tableName: string }> = []
    const errors: Array<{ name: string; error: string }> = []

    const MakerModel = ModelRegistry.get('maker_models')
    if (!MakerModel) {
      return res.status(500).json({
        success: false,
        error: { code: 'MAKER_NOT_AVAILABLE', message: 'Maker module is not installed or activated' },
      })
    }

    for (const model of data.models) {
      try {
        // Ensure table name has the ext_ prefix for external API models
        const tableName = model.tableName.startsWith('ext_')
          ? model.tableName
          : `ext_${model.tableName}`

        // Check if model already exists
        const existing = await (MakerModel as any).findOne({ tableName })
        if (existing) {
          errors.push({ name: model.name, error: `Model with table name "${tableName}" already exists` })
          continue
        }

        // Build schema from inferred fields
        const schema: Record<string, any> = {
          id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
        }

        for (const field of model.fields) {
          if (field.name === 'id' || field.name === '_id') continue

          const fieldDef: Record<string, any> = {
            type: mapInferredTypeToSchema(field.type),
          }

          if (field.required) fieldDef.required = true
          if (field.type === 'string' && !field.enum) fieldDef.length = 255
          if (field.type === 'text') fieldDef.length = undefined
          if (field.enum && field.enum.length > 0) {
            fieldDef.type = 'enum'
            fieldDef.enumName = `${tableName}_${field.name}_enum`
            fieldDef.enum = field.enum
          }
          if (field.reference && field.reference !== 'self') {
            fieldDef.type = 'uuid'
            fieldDef.reference = { table: field.reference, field: 'id', onDelete: 'SET NULL' }
          }

          schema[field.name] = fieldDef
        }

        // Add timestamp fields
        schema.createdAt = { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
        schema.updatedAt = { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
        schema.createdBy = { type: 'uuid' }
        schema.updatedBy = { type: 'uuid' }

        // Build metadata
        const metadata: Record<string, any> = {
          source: 'api_inferencer',
          endpoint: model.endpoint,
          inferredAt: new Date().toISOString(),
          sampleCount: model.sampleData?.length || 0,
        }
        if (data.integrationId) {
          metadata.integrationId = data.integrationId
        }

        // Build relations
        const relations: Record<string, any> = {}
        for (const rel of model.relationships) {
          relations[rel.field] = {
            type: rel.type,
            model: rel.targetModel,
            foreignKey: rel.type === 'many2one' ? rel.field : `${model.name.toLowerCase()}_id`,
          }
        }

        // Create the MakerModel record
        const record = await (MakerModel as any).create({
          name: model.name,
          tableName,
          className: model.name,
          description: `Auto-inferred from external API endpoint ${model.endpoint}`,
          schema,
          options: {
            timestamps: true,
            softDelete: false,
            audit: false,
            acl: true,
            multiTenant: false,
          },
          relations: Object.keys(relations).length > 0 ? relations : null,
          status: 'draft',
          metadata,
        })

        createdIds.push({ name: model.name, id: record.id, tableName })

        // Generate views if requested
        if (data.createViews) {
          try {
            const { MakerViewBuilder } = await import('../../../maker/services/MakerViewBuilder')

            const listView = MakerViewBuilder.generateListView(model.name, tableName, schema, 'inferencer')
            const formView = MakerViewBuilder.generateFormView(model.name, tableName, schema, 'inferencer')

            const View = ModelRegistry.get('views')
            if (View) {
              await (View as any).create({
                ...listView,
                definition: typeof listView.definition === 'string'
                  ? listView.definition
                  : JSON.stringify(listView.definition),
              }).catch(() => {})

              await (View as any).create({
                ...formView,
                definition: typeof formView.definition === 'string'
                  ? formView.definition
                  : JSON.stringify(formView.definition),
              }).catch(() => {})
            }
          } catch (viewError: any) {
            logger.warn(`Inferencer: Failed to generate views for ${model.name}: ${viewError.message}`)
          }
        }
      } catch (modelError: any) {
        errors.push({ name: model.name, error: modelError.message })
        logger.error(`Inferencer: Failed to create model ${model.name}`, { error: modelError.message })
      }
    }

    return res.json({
      success: true,
      data: {
        created: createdIds,
        errors,
        summary: `Created ${createdIds.length} model(s), ${errors.length} error(s)`,
      },
    })
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: error.errors },
      })
    }
    logger.error('Inferencer create-models failed', { error: error.message })
    return res.status(500).json({
      success: false,
      error: { code: 'CREATE_MODELS_FAILED', message: error.message },
    })
  }
})

// ── POST /api/admin/integrations/proxy ───────────────────────────────

/**
 * Proxy requests to external APIs through configured integrations.
 * Looks up the integration config from the database, applies stored credentials,
 * forwards the request, and returns the response.
 */
router.post('/integrations/proxy', async (req: Request, res: Response) => {
  try {
    const data = proxySchema.parse(req.body)
    const userId = req.user?.id || 'anonymous'

    // Look up integration config from DB
    const integration = await lookupIntegration(data.integrationCode)
    if (!integration) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'INTEGRATION_NOT_FOUND',
          message: `Integration "${data.integrationCode}" not found or not active`,
        },
      })
    }

    // Build the target URL
    const baseUrl = (integration.baseUrl || '').replace(/\/$/, '')
    const targetUrl = new URL(`${baseUrl}${data.endpoint}`)

    // Add query params for GET requests
    if (data.method === 'GET' && data.params) {
      for (const [key, value] of Object.entries(data.params)) {
        if (value !== null && value !== undefined) {
          targetUrl.searchParams.set(key, String(value))
        }
      }
    }

    // Build headers from integration config
    const proxyHeaders: Record<string, string> = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'Buildlish-Integration-Proxy/1.0',
      ...data.headers,
    }

    // Apply stored authentication
    if (integration.authType === 'bearer_token' && integration.token) {
      proxyHeaders['Authorization'] = `Bearer ${integration.token}`
    } else if (integration.authType === 'basic' && integration.token) {
      proxyHeaders['Authorization'] = `Basic ${integration.token}`
    } else if (integration.authType === 'api_key' && integration.apiKey) {
      proxyHeaders[integration.apiKeyHeader || 'X-API-Key'] = integration.apiKey
    }

    // Apply any additional headers from integration config
    if (integration.headers && typeof integration.headers === 'object') {
      Object.assign(proxyHeaders, integration.headers)
    }

    // Forward the request
    const fetchOptions: RequestInit = {
      method: data.method,
      headers: proxyHeaders,
      signal: AbortSignal.timeout(30000),
    }

    if (['POST', 'PUT', 'PATCH'].includes(data.method) && data.body !== undefined) {
      fetchOptions.body = JSON.stringify(data.body)
    }

    const startTime = Date.now()
    const proxyRes = await fetch(targetUrl.toString(), fetchOptions)
    const duration = Date.now() - startTime

    let responseBody: any
    const contentType = proxyRes.headers.get('content-type') || ''
    if (contentType.includes('json')) {
      responseBody = await proxyRes.json()
    } else {
      responseBody = await proxyRes.text()
    }

    // Log the integration call (best-effort, non-blocking)
    logIntegrationCall({
      integrationCode: data.integrationCode,
      endpoint: data.endpoint,
      method: data.method,
      statusCode: proxyRes.status,
      duration,
      userId,
    }).catch(() => {})

    if (!proxyRes.ok) {
      return res.status(proxyRes.status).json({
        success: false,
        error: {
          code: 'EXTERNAL_API_ERROR',
          message: `External API returned ${proxyRes.status}`,
          statusCode: proxyRes.status,
          response: responseBody,
        },
      })
    }

    return res.json({
      success: true,
      data: responseBody,
      meta: {
        statusCode: proxyRes.status,
        duration,
        endpoint: data.endpoint,
      },
    })
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: error.errors },
      })
    }
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({
        success: false,
        error: { code: 'PROXY_TIMEOUT', message: 'External API request timed out' },
      })
    }
    logger.error('Integration proxy failed', { error: error.message })
    return res.status(500).json({
      success: false,
      error: { code: 'PROXY_ERROR', message: error.message },
    })
  }
})

// ── Helpers ──────────────────────────────────────────────────────────

/**
 * Map inferred field type to Buildlish schema type for MakerModel creation.
 */
function mapInferredTypeToSchema(inferredType: string): string {
  const map: Record<string, string> = {
    'email': 'string',
    'phone': 'string',
    'url': 'string',
    'password': 'string',
    'color': 'string',
    'slug': 'string',
    'money': 'decimal',
    'datetime': 'timestamptz',
    'selection': 'enum',
    'many2one': 'uuid',
    'one2many': 'jsonb',
    'rating': 'integer',
    'uuid': 'uuid',
    'string': 'string',
    'text': 'text',
    'integer': 'integer',
    'float': 'float',
    'boolean': 'boolean',
    'date': 'date',
    'time': 'time',
    'html': 'text',
    'json': 'jsonb',
    'jsonb': 'jsonb',
  }
  return map[inferredType] || 'string'
}

/**
 * Look up an integration configuration from the database.
 * Tries the settings table, then falls back to a dedicated integrations table.
 */
async function lookupIntegration(code: string): Promise<{
  baseUrl: string
  authType?: string
  token?: string
  apiKey?: string
  apiKeyHeader?: string
  headers?: Record<string, string>
} | null> {
  try {
    // Try looking up in settings table (key: integration.<code>)
    const settingKey = `integration.${code}`
    const setting = await db.getOne<{ value: string }>(
      `SELECT value FROM settings WHERE key = $1 AND status = 'active'`,
      [settingKey]
    )
    if (setting?.value) {
      const config = typeof setting.value === 'string' ? JSON.parse(setting.value) : setting.value
      return config
    }

    // Try a dedicated integrations table if it exists
    const integration = await db.getOne<{
      base_url: string
      auth_type: string
      credentials: string
      headers: string
    }>(
      `SELECT base_url, auth_type, credentials, headers
       FROM integrations
       WHERE code = $1 AND status = 'active'
       LIMIT 1`,
      [code]
    ).catch(() => null)

    if (integration) {
      const credentials = typeof integration.credentials === 'string'
        ? JSON.parse(integration.credentials)
        : (integration.credentials || {})
      const headers = typeof integration.headers === 'string'
        ? JSON.parse(integration.headers)
        : (integration.headers || {})

      return {
        baseUrl: integration.base_url,
        authType: integration.auth_type,
        token: credentials.token,
        apiKey: credentials.apiKey,
        apiKeyHeader: credentials.apiKeyHeader,
        headers,
      }
    }

    return null
  } catch (error: any) {
    logger.warn(`Failed to look up integration "${code}": ${error.message}`)
    return null
  }
}

/**
 * Log an integration proxy call for auditing / analytics.
 */
async function logIntegrationCall(entry: {
  integrationCode: string
  endpoint: string
  method: string
  statusCode: number
  duration: number
  userId: string
}): Promise<void> {
  try {
    await db.query(
      `INSERT INTO integration_logs (integration_code, endpoint, method, status_code, duration_ms, user_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
      [entry.integrationCode, entry.endpoint, entry.method, entry.statusCode, entry.duration, entry.userId]
    )
  } catch {
    // Table may not exist yet — this is non-critical logging
  }
}

export default router
