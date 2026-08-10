/**
 * generateOpenAPI — walk ModelRegistry + each model's `actions`
 * declaration + the ApiRouter's known per-model route shape, emit a
 * complete OpenAPI 3.0 document.
 *
 * The path set per model mirrors `packages/core/src/api/ApiRouter.ts`.
 * That file is the source of truth; whenever a new route is added
 * there it should also be added in `buildModelPaths` below so the
 * spec stays accurate. (Auto-discovery of mounted express routes is
 * possible but unreliable — express doesn't expose a clean catalogue
 * once routes are mounted, and module-mounted custom routers wouldn't
 * be enumerated either way.)
 *
 * Tagging: each model is tagged with its owning module. The mapping
 * comes from ModuleLoader (a discovered manifest declares its
 * `models[]`). Models with no owner get the synthetic 'misc' tag.
 *
 * Server URL: callers pass it in via `opts.serverUrl` so dev/staging/
 * prod docs can advertise the right hostname without redeploying.
 */
import { ModelRegistry } from '../model/registry.js'
import { modelToSchema } from './fieldToSchema.js'
import type { OpenAPIDocument, PathItem, SchemaObject } from './types.js'

export interface GenerateOpts {
  title?: string
  version?: string
  description?: string
  serverUrl?: string
  /** Restrict the spec to a subset of models. Useful for per-module specs. */
  onlyModels?: string[]
  /** Pre-built map of model → owning module code. When omitted, every
   *  model gets the 'misc' tag. */
  moduleByModel?: Record<string, string>
}

export function generateOpenAPI(opts: GenerateOpts = {}): OpenAPIDocument {
  const all = Array.from(ModelRegistry.getAllModels().entries())
  const models = opts.onlyModels
    ? all.filter(([name]) => opts.onlyModels!.includes(name))
    : all

  const moduleByModel = opts.moduleByModel || {}
  const tagSet = new Set<string>()

  const paths: Record<string, PathItem> = {}
  const schemas: Record<string, SchemaObject> = {}

  for (const [tableName, ModelClass] of models) {
    const cls = ModelClass as any
    const schema = cls.schema || {}
    const actions: Record<string, any> = cls.actions || {}

    const tag = moduleByModel[tableName] || 'misc'
    tagSet.add(tag)

    const componentName = pascalCase(tableName)
    schemas[componentName] = modelToSchema(componentName, schema)
    schemas[`${componentName}List`] = paginatedListSchema(componentName)

    // Standard CRUD + introspection per-model paths.
    Object.assign(paths, buildModelPaths(tableName, componentName, tag, actions))
  }

  const tags = Array.from(tagSet).sort().map((name) => ({ name, description: `Models owned by the ${name} module` }))

  return {
    openapi: '3.0.3',
    info: {
      title: opts.title || 'Buildlish API',
      version: opts.version || '1.0.0',
      description:
        opts.description ||
        'Auto-generated OpenAPI 3.0 spec for the Buildlish gateway. Every registered model gets the standard CRUD + introspection paths. Custom actions appear as POST /api/v1/{model}/action/{name}.',
    },
    servers: opts.serverUrl ? [{ url: opts.serverUrl, description: 'gateway' }] : undefined,
    tags,
    paths,
    components: {
      schemas: { ...schemas, ...sharedSchemas() },
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    security: [{ bearerAuth: [] }],
  }
}

// ── per-model paths ───────────────────────────────────────────────

function buildModelPaths(
  table: string,
  component: string,
  tag: string,
  actions: Record<string, any>,
): Record<string, PathItem> {
  const base = `/api/v1/${table}`
  const idPath = `${base}/{id}`
  const paths: Record<string, PathItem> = {}

  const tagArr = [tag]
  const op = (
    summary: string,
    operationId: string,
    responses: Record<string, any>,
    extras: any = {},
  ) => ({ tags: tagArr, summary, operationId, responses, ...extras })

  paths[base] = {
    get: op(
      `List ${table}`,
      `${table}.list`,
      {
        '200': {
          description: 'Paged list',
          content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}List` } } },
        },
      },
      {
        parameters: [
          paramQuery('limit', 'integer', 'Page size (default 50, max 500)'),
          paramQuery('offset', 'integer', 'Row offset for pagination'),
          paramQuery('sort', 'string', 'Comma-separated sort: `field` ASC, `-field` DESC'),
          paramQuery('domain', 'string', 'JSON-encoded Buildlish domain expression'),
          paramQuery('fields', 'string', 'Comma-separated projection'),
          paramQuery('q', 'string', 'Free-text keyword search'),
        ],
      },
    ),
    post: op(
      `Create ${table}`,
      `${table}.create`,
      {
        '201': {
          description: 'Created',
          content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } },
        },
      },
      {
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } },
        },
      },
    ),
  }

  paths[idPath] = {
    parameters: [paramPath('id', 'Row id (uuid)')],
    get: op(
      `Read ${table}`,
      `${table}.read`,
      {
        '200': { description: 'Found', content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } } },
        '404': { $ref: '#/components/responses/NotFound' },
      },
    ),
    patch: op(
      `Update ${table} (partial)`,
      `${table}.update`,
      {
        '200': { description: 'Updated', content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } } },
        '404': { $ref: '#/components/responses/NotFound' },
      },
      { requestBody: { required: true, content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } } } },
    ),
    put: op(
      `Replace ${table}`,
      `${table}.replace`,
      {
        '200': { description: 'Replaced', content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } } },
      },
      { requestBody: { required: true, content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}` } } } } },
    ),
    delete: op(
      `Delete ${table}`,
      `${table}.delete`,
      {
        '204': { description: 'Deleted' },
        '404': { $ref: '#/components/responses/NotFound' },
      },
    ),
  }

  paths[`${base}/schema`] = {
    get: op(`Get ${table} schema`, `${table}.schema`, {
      '200': { description: 'Model schema + field metadata', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/count`] = {
    get: op(`Count ${table}`, `${table}.count`, {
      '200': { description: 'Row count', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer' } } } } } },
    }, {
      parameters: [paramQuery('domain', 'string', 'JSON-encoded Buildlish domain expression')],
    }),
  }

  paths[`${base}/search`] = {
    post: op(`Advanced search on ${table}`, `${table}.search`, {
      '200': { description: 'Matched rows', content: { 'application/json': { schema: { $ref: `#/components/schemas/${component}List` } } } },
    }, {
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/aggregate`] = {
    post: op(`Aggregate ${table}`, `${table}.aggregate`, {
      '200': { description: 'Aggregation result', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }, {
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/bulk`] = {
    post: op(`Bulk create ${table}`, `${table}.bulk_create`, {
      '200': { description: 'Created rows', content: { 'application/json': { schema: { type: 'array', items: { $ref: `#/components/schemas/${component}` } } } } },
    }, {
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: { $ref: `#/components/schemas/${component}` } } } } },
    }),
  }

  paths[`${base}/batch`] = {
    post: op(`Batch operations on ${table}`, `${table}.batch`, {
      '200': { description: 'Batch result', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }, {
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/import`] = {
    post: op(`Import ${table} (CSV/JSON)`, `${table}.import`, {
      '200': { description: 'Import summary', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }, {
      requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/export`] = {
    post: op(`Export ${table} (CSV/XLSX)`, `${table}.export`, {
      '200': { description: 'Export file', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } },
    }, {
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/onchange`] = {
    post: op(`Compute onchange diffs for ${table}`, `${table}.onchange`, {
      '200': { description: 'Field diffs', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }, {
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
    }),
  }

  paths[`${base}/actions`] = {
    get: op(`List actions on ${table}`, `${table}.actions`, {
      '200': { description: 'Available server actions', content: { 'application/json': { schema: { type: 'array', items: { type: 'object', additionalProperties: true } } } } },
    }),
  }

  // Custom actions — one POST endpoint per action key. Keeps each
  // discoverable in the Swagger UI navigation.
  for (const [actionName, actionDef] of Object.entries(actions || {})) {
    paths[`${base}/action/${actionName}`] = {
      post: op(
        `${(actionDef as any)?.string || (actionDef as any)?.label || actionName} (${table})`,
        `${table}.action.${actionName}`,
        {
          '200': { description: 'Action result', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
        },
        {
          description: (actionDef as any)?.description,
          requestBody: {
            required: false,
            content: { 'application/json': { schema: { type: 'object', properties: { ids: { type: 'array', items: { type: 'string', format: 'uuid' } }, params: { type: 'object', additionalProperties: true } } } } },
          },
        },
      ),
    }
  }

  return paths
}

// ── shared / reusable schemas ─────────────────────────────────────

function paginatedListSchema(component: string): SchemaObject {
  return {
    type: 'object',
    properties: {
      data: { type: 'array', items: { $ref: `#/components/schemas/${component}` } },
      meta: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          limit: { type: 'integer' },
          offset: { type: 'integer' },
        },
      },
    },
    required: ['data'],
  }
}

function sharedSchemas(): Record<string, SchemaObject> {
  return {
    Error: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: false },
        error: { type: 'string' },
        code: { type: 'string' },
      },
      required: ['success', 'error'],
    },
  }
}

function paramPath(name: string, description?: string) {
  return { name, in: 'path' as const, required: true, schema: { type: 'string' as const }, description }
}

function paramQuery(name: string, type: 'string' | 'integer', description?: string) {
  return { name, in: 'query' as const, required: false, schema: { type }, description }
}

// PascalCase('queue_jobs') === 'QueueJobs'; preserves model identity
// in the schema component names so the Swagger UI navigation reads
// naturally.
function pascalCase(s: string): string {
  return s
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join('')
}
