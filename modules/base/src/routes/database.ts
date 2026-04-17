import { Router } from 'express'
import { db, ModelRegistry, ApiRouter } from '@buildlish/core'

const router = Router()

/**
 * GET /tables
 * List all tables with row counts, sizes, and model registration status.
 */
router.get('/tables', async (_req, res) => {
  try {
    const tables = await db.getMany<{
      table_name: string
      row_estimate: number
      total_size: string
      table_size: string
      index_size: string
    }>(`
      SELECT
        c.relname                                 AS table_name,
        c.reltuples::bigint                       AS row_estimate,
        pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size,
        pg_size_pretty(pg_relation_size(c.oid))        AS table_size,
        pg_size_pretty(pg_indexes_size(c.oid))         AS index_size
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
        AND c.relkind = 'r'
      ORDER BY c.relname
    `)

    const registeredModels = ModelRegistry.getAll()

    const result = tables.map((t) => ({
      name: t.table_name,
      rowEstimate: Number(t.row_estimate),
      totalSize: t.total_size,
      tableSize: t.table_size,
      indexSize: t.index_size,
      hasModel: registeredModels.has(t.table_name),
    }))

    res.json({ success: true, data: result })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

/**
 * GET /tables/:name
 * Get detailed column info for a specific table.
 */
router.get('/tables/:name', async (req, res) => {
  try {
    const { name } = req.params

    // Validate table name (prevent injection)
    if (!/^[a-z_][a-z0-9_]*$/i.test(name)) {
      return res.status(400).json({ success: false, error: 'Invalid table name' })
    }

    // Columns
    const columns = await db.getMany<{
      column_name: string
      data_type: string
      udt_name: string
      is_nullable: string
      column_default: string | null
      character_maximum_length: number | null
      numeric_precision: number | null
      numeric_scale: number | null
      ordinal_position: number
    }>(`
      SELECT
        column_name,
        data_type,
        udt_name,
        is_nullable,
        column_default,
        character_maximum_length,
        numeric_precision,
        numeric_scale,
        ordinal_position
      FROM information_schema.columns
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema') AND table_name = $1
      ORDER BY ordinal_position
    `, [name])

    if (columns.length === 0) {
      return res.status(404).json({ success: false, error: 'Table not found' })
    }

    // Primary key columns
    const pkCols = await db.getMany<{ column_name: string }>(`
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.constraint_schema = kcu.constraint_schema
      WHERE tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        AND tc.table_name = $1
        AND tc.constraint_type = 'PRIMARY KEY'
    `, [name])
    const pkSet = new Set(pkCols.map((r) => r.column_name))

    // Foreign keys
    const fks = await db.getMany<{
      column_name: string
      foreign_table: string
      foreign_column: string
    }>(`
      SELECT
        kcu.column_name,
        ccu.table_name AS foreign_table,
        ccu.column_name AS foreign_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.constraint_schema = kcu.constraint_schema
      JOIN information_schema.constraint_column_usage ccu
        ON tc.constraint_name = ccu.constraint_name
        AND tc.constraint_schema = ccu.constraint_schema
      WHERE tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        AND tc.table_name = $1
        AND tc.constraint_type = 'FOREIGN KEY'
    `, [name])
    const fkMap = new Map(fks.map((f) => [f.column_name, { table: f.foreign_table, column: f.foreign_column }]))

    // Unique constraints
    const uniques = await db.getMany<{ column_name: string }>(`
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.constraint_schema = kcu.constraint_schema
      WHERE tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        AND tc.table_name = $1
        AND tc.constraint_type = 'UNIQUE'
    `, [name])
    const uniqueSet = new Set(uniques.map((r) => r.column_name))

    // Indexes
    const indexes = await db.getMany<{
      indexname: string
      indexdef: string
    }>(`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE schemaname NOT IN ('pg_catalog', 'information_schema') AND tablename = $1
      ORDER BY indexname
    `, [name])

    // Exact row count
    const countResult = await db.getOne<{ count: string }>(`SELECT count(*) FROM "${name}"`)
    const rowCount = countResult ? parseInt(countResult.count, 10) : 0

    const result = {
      name,
      rowCount,
      columns: columns.map((c) => ({
        name: c.column_name,
        type: c.udt_name,
        dataType: c.data_type,
        nullable: c.is_nullable === 'YES',
        default: c.column_default,
        maxLength: c.character_maximum_length,
        precision: c.numeric_precision,
        scale: c.numeric_scale,
        isPrimary: pkSet.has(c.column_name),
        isUnique: uniqueSet.has(c.column_name),
        foreignKey: fkMap.get(c.column_name) || null,
      })),
      indexes: indexes.map((i) => ({
        name: i.indexname,
        definition: i.indexdef,
      })),
    }

    res.json({ success: true, data: result })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

/**
 * GET /models
 * List all registered Buildlish models with their schema definitions.
 */
router.get('/models', async (_req, res) => {
  try {
    const allModels = ModelRegistry.getAll()
    const result: any[] = []

    for (const [tableName, model] of allModels) {
      const schema = (model as any).schema || {}
      const options = (model as any).options || {}

      const fields = Object.entries(schema).map(([fieldName, def]: [string, any]) => ({
        name: fieldName,
        type: typeof def === 'string' ? def : def.type,
        required: typeof def === 'object' ? !!def.required : false,
        unique: typeof def === 'object' ? !!def.unique : false,
        reference: typeof def === 'object' ? def.reference || null : null,
        translate: typeof def === 'object' ? !!def.translate : false,
        compute: typeof def === 'object' ? def.compute || null : null,
        virtual: typeof def === 'object' ? !!def.virtual : false,
      }))

      result.push({
        tableName,
        className: model.name,
        fieldCount: fields.length,
        fields,
        options: {
          timestamps: options.timestamps !== false,
          softDelete: !!options.softDelete || !!options.paranoid,
          multiTenant: options.multiTenant !== false,
          audit: !!options.audit,
          acl: options.acl !== false,
        },
      })
    }

    result.sort((a, b) => a.tableName.localeCompare(b.tableName))
    res.json({ success: true, data: result })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

/**
 * POST /query
 * Execute a read-only SQL query. Only SELECT, WITH, and EXPLAIN are allowed.
 */
router.post('/query', async (req, res) => {
  try {
    const { sql } = req.body

    if (!sql || typeof sql !== 'string') {
      return res.status(400).json({ success: false, error: 'SQL query is required' })
    }

    // Strip comments and normalize whitespace
    const normalized = sql
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim()
      .toUpperCase()

    const allowed = ['SELECT', 'WITH', 'EXPLAIN']
    const startsWithAllowed = allowed.some((kw) => normalized.startsWith(kw))

    if (!startsWithAllowed) {
      return res.status(403).json({
        success: false,
        error: 'Only SELECT, WITH, and EXPLAIN queries are allowed',
      })
    }

    // Block dangerous patterns even inside CTEs
    const dangerous = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|COPY)\b/i
    if (dangerous.test(normalized)) {
      return res.status(403).json({
        success: false,
        error: 'Query contains disallowed statements',
      })
    }

    const startTime = Date.now()
    const result = await db.query(sql)
    const duration = Date.now() - startTime

    const columns = result.fields?.map((f: any) => f.name) || []

    res.json({
      success: true,
      data: {
        columns,
        rows: result.rows,
        rowCount: result.rowCount,
        duration,
      },
    })
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message })
  }
})

/**
 * GET /api-docs
 * Returns enriched API documentation with all endpoints, model schemas, and static routes.
 */
router.get('/api-docs', async (_req, res) => {
  try {
    const registeredApis = ApiRouter.getRegisteredApis()
    const allModels = ModelRegistry.getAll()

    // Route pattern → documentation mapping
    const routeDocs: Record<string, { method: string; suffix: string; description: string; params?: any[]; body?: any; response?: any }> = {
      'GET list': { method: 'GET', suffix: '', description: 'List records with pagination, filtering, and sorting', params: [
        { name: 'page', type: 'number', required: false, description: 'Page number (default: 1)' },
        { name: 'limit', type: 'number', required: false, description: 'Records per page (default: 20)' },
        { name: 'sort', type: 'string', required: false, description: 'Sort fields, prefix - for DESC (e.g. name,-createdAt)' },
        { name: 'domain', type: 'json', required: false, description: 'Domain filter expression' },
        { name: 'fields', type: 'string', required: false, description: 'Comma-separated field names to select' },
        { name: 'search', type: 'string', required: false, description: 'Full-text search query' },
      ], response: { status: 200, example: '{ success, data: [...], meta: { total, page, limit, pages } }' } },
      'GET schema': { method: 'GET', suffix: '/schema', description: 'Get model field definitions', response: { status: 200, example: '{ model, fields: { fieldName: { type, string, required, relation } } }' } },
      'GET count': { method: 'GET', suffix: '/count', description: 'Count records matching filters', params: [
        { name: 'domain', type: 'json', required: false, description: 'Domain filter expression' },
      ], response: { status: 200, example: '{ success, data: { count: number } }' } },
      'GET actions': { method: 'GET', suffix: '/actions', description: 'List available server actions', response: { status: 200, example: '{ success, data: [{ name, label, multi, confirm }] }' } },
      'POST action': { method: 'POST', suffix: '/action/:method', description: 'Execute a server action', body: { contentType: 'application/json', example: '{ ids: ["uuid"], params?: {} }' }, response: { status: 200, example: '{ success, data: any }' } },
      'GET workflow': { method: 'GET', suffix: '/workflow/:id', description: 'Get workflow state and available transitions', response: { status: 200, example: '{ success, data: { field, currentState, states, transitions } }' } },
      'POST onchange': { method: 'POST', suffix: '/onchange', description: 'Execute field onchange handlers', body: { contentType: 'application/json', example: '{ record: {}, changes: {} }' }, response: { status: 200, example: '{ success, data: { values: {} } }' } },
      'POST aggregate': { method: 'POST', suffix: '/aggregate', description: 'Aggregate data with grouping', body: { contentType: 'application/json', example: '{ groupBy: ["field"], measures: [{ field, fn: "sum"|"count"|"avg" }], domain? }' }, response: { status: 200, example: '{ success, data: [...] }' } },
      'GET byId': { method: 'GET', suffix: '/:id', description: 'Get a single record by UUID', response: { status: 200, example: '{ success, data: { ...record } }' } },
      'POST create': { method: 'POST', suffix: '', description: 'Create a new record', body: { contentType: 'application/json', example: '{ field: value, ... }' }, response: { status: 201, example: '{ success, data: { ...record } }' } },
      'PUT update': { method: 'PUT', suffix: '/:id', description: 'Full update of a record', body: { contentType: 'application/json', example: '{ field: value, ... }' }, response: { status: 200, example: '{ success, data: { ...record } }' } },
      'PATCH partial': { method: 'PATCH', suffix: '/:id', description: 'Partial update of a record', body: { contentType: 'application/json', example: '{ field: value }' }, response: { status: 200, example: '{ success, data: { ...record } }' } },
      'DELETE delete': { method: 'DELETE', suffix: '/:id', description: 'Delete a record', response: { status: 200, example: '{ success, data: { deleted: true } }' } },
      'POST bulk': { method: 'POST', suffix: '/bulk', description: 'Bulk create, update, or delete', body: { contentType: 'application/json', example: '{ operation: "create"|"update"|"delete", data: [...] }' }, response: { status: 200, example: '{ success, data: [...], message }' } },
      'POST import/preview': { method: 'POST', suffix: '/import/preview', description: 'Preview CSV/Excel import', body: { contentType: 'multipart/form-data', example: 'file: <upload>' }, response: { status: 200, example: '{ success, data: { columns, preview } }' } },
      'POST import/execute': { method: 'POST', suffix: '/import/execute', description: 'Execute CSV/Excel import', body: { contentType: 'multipart/form-data', example: 'file: <upload>' }, response: { status: 200, example: '{ success, data: { imported, errors } }' } },
      'POST report/execute': { method: 'POST', suffix: '/report/execute', description: 'Execute a report', body: { contentType: 'application/json', example: '{ template, filters? }' }, response: { status: 200, example: '{ success, data }' } },
      'POST report/export': { method: 'POST', suffix: '/report/export', description: 'Export report as PDF/Excel/CSV', body: { contentType: 'application/json', example: '{ template, format }' }, response: { status: 200, example: 'Binary file stream' } },
      'POST export': { method: 'POST', suffix: '/export', description: 'Export current list as CSV/Excel', body: { contentType: 'application/json', example: '{ format, fields?, domain? }' }, response: { status: 200, example: 'Binary file stream' } },
      'GET print-templates': { method: 'GET', suffix: '/print-templates', description: 'List available print templates', response: { status: 200, example: '{ success, data: [{ id, name, format }] }' } },
      'POST print': { method: 'POST', suffix: '/print/:id', description: 'Print document for a record', body: { contentType: 'application/json', example: '{ templateId?, paperSizeId? }' }, response: { status: 200, example: 'Binary PDF stream' } },
      'POST print-batch': { method: 'POST', suffix: '/print-batch', description: 'Batch print multiple records', body: { contentType: 'application/json', example: '{ ids: [...], templateId }' }, response: { status: 200, example: 'Binary PDF stream' } },
      'POST print-preview': { method: 'POST', suffix: '/print-preview', description: 'Preview print template', body: { contentType: 'application/json', example: '{ templateId, recordId? }' }, response: { status: 200, example: 'Binary PDF stream' } },
    }

    // Parse route string like "GET /api/v1/companies" into { method, path }
    function parseRoute(route: string) {
      const spaceIdx = route.indexOf(' ')
      return { method: route.slice(0, spaceIdx), path: route.slice(spaceIdx + 1) }
    }

    // Match a route string to a routeDocs entry
    function matchRouteDocs(route: string, basePath: string) {
      const { method, path } = parseRoute(route)
      const suffix = path.slice(basePath.length)

      for (const [, doc] of Object.entries(routeDocs)) {
        if (doc.method === method) {
          // Normalize :param patterns for matching
          const docSuffix = doc.suffix.replace(/:[\w]+/g, ':p')
          const routeSuffix = suffix.replace(/:[a-zA-Z_]+/g, ':p')
          if (docSuffix === routeSuffix) return doc
        }
      }
      return null
    }

    const categories: any[] = []

    // Model categories
    for (const [modelName, apiInfo] of registeredApis) {
      const modelClass = allModels.get(modelName)
      const schema = modelClass ? (modelClass as any).schema || {} : {}
      const options = modelClass ? (modelClass as any).options || {} : {}

      const fields = Object.entries(schema).map(([name, def]: [string, any]) => ({
        name,
        type: typeof def === 'string' ? def : def.type,
        required: typeof def === 'object' ? !!def.required : false,
        unique: typeof def === 'object' ? !!def.unique : false,
        reference: typeof def === 'object' ? def.reference || null : null,
        translate: typeof def === 'object' ? !!def.translate : false,
      }))

      const endpoints = (apiInfo.routes as string[]).map((route: string) => {
        const { method, path } = parseRoute(route)
        const doc = matchRouteDocs(route, apiInfo.endpoint)
        return {
          method,
          path,
          description: doc?.description || '',
          auth: true,
          requestParams: doc?.params || undefined,
          requestBody: doc?.body || undefined,
          response: doc?.response || undefined,
        }
      })

      const className = modelClass ? modelClass.name : modelName
      categories.push({
        name: className,
        type: 'model',
        description: `CRUD API for ${className} (${modelName})`,
        model: {
          tableName: modelName,
          className,
          fields,
          options: {
            timestamps: options.timestamps !== false,
            softDelete: !!options.softDelete,
            multiTenant: options.multiTenant !== false,
            audit: !!options.audit,
            acl: options.acl !== false,
          },
        },
        endpoints,
      })
    }

    categories.sort((a: any, b: any) => a.name.localeCompare(b.name))

    // Static categories
    categories.push({
      name: 'Authentication',
      type: 'auth',
      description: 'User authentication, sessions, and preferences',
      endpoints: [
        { method: 'GET', path: '/api/auth/setup-status', description: 'Check if initial admin setup is needed', auth: false },
        { method: 'POST', path: '/api/auth/setup-admin', description: 'Create the first admin user', auth: false, requestBody: { contentType: 'application/json', example: '{ username, email, password, firstName, lastName }' } },
        { method: 'POST', path: '/api/auth/login', description: 'Authenticate and get JWT token', auth: false, requestBody: { contentType: 'application/json', example: '{ username, password, rememberMe? }' }, response: { status: 200, example: '{ success, data: { user, token, refreshToken, preferences } }' } },
        { method: 'POST', path: '/api/auth/logout', description: 'Revoke current session', auth: true },
        { method: 'POST', path: '/api/auth/refresh', description: 'Refresh access token', auth: false, requestBody: { contentType: 'application/json', example: '{ refreshToken }' } },
        { method: 'GET', path: '/api/auth/profile', description: 'Get current user profile', auth: true },
        { method: 'PUT', path: '/api/auth/password', description: 'Change user password', auth: true, requestBody: { contentType: 'application/json', example: '{ currentPassword, newPassword }' } },
        { method: 'POST', path: '/api/auth/verify', description: 'Verify token validity', auth: false, requestBody: { contentType: 'application/json', example: '{ token }' } },
        { method: 'GET', path: '/api/auth/preferences', description: 'Get user UI preferences', auth: true },
        { method: 'PUT', path: '/api/auth/preferences', description: 'Save user UI preferences', auth: true, requestBody: { contentType: 'application/json', example: '{ theme, color, radius, locale }' } },
      ],
    })

    categories.push({
      name: 'Attachments',
      type: 'attachment',
      description: 'File upload, download, and management',
      endpoints: [
        { method: 'POST', path: '/api/v1/attachments/upload', description: 'Upload a file (multipart)', auth: true, requestBody: { contentType: 'multipart/form-data', example: 'file, name?, resModel?, resId?' } },
        { method: 'GET', path: '/api/v1/attachments/:id/download', description: 'Download file content', auth: true },
        { method: 'GET', path: '/api/v1/attachments/:id/meta', description: 'Get attachment metadata', auth: true },
        { method: 'DELETE', path: '/api/v1/attachments/:id', description: 'Delete an attachment', auth: true },
        { method: 'GET', path: '/api/v1/attachments', description: 'List attachments with filters', auth: true },
      ],
    })

    categories.push({
      name: 'Admin',
      type: 'admin',
      description: 'Module management and system administration',
      endpoints: [
        { method: 'POST', path: '/api/admin/reload', description: 'Reload all modules (discover + upgrade)', auth: true },
        { method: 'POST', path: '/api/admin/modules/:code/upgrade', description: 'Upgrade a single module', auth: true },
        { method: 'POST', path: '/api/admin/modules/:code/install', description: 'Install a new module', auth: true },
        { method: 'GET', path: '/api/admin/database/tables', description: 'List all database tables', auth: true },
        { method: 'GET', path: '/api/admin/database/tables/:name', description: 'Get column details for a table', auth: true },
        { method: 'GET', path: '/api/admin/database/models', description: 'List all registered models', auth: true },
        { method: 'POST', path: '/api/admin/database/query', description: 'Execute read-only SQL query', auth: true },
      ],
    })

    categories.push({
      name: 'Health',
      type: 'health',
      description: 'Server health and status',
      endpoints: [
        { method: 'GET', path: '/health', description: 'Basic health check', auth: false, response: { status: 200, example: '{ status: "ok", timestamp }' } },
        { method: 'GET', path: '/api', description: 'API root info', auth: false, response: { status: 200, example: '{ message, version, status }' } },
      ],
    })

    // --- GraphQL ---
    categories.push({
      name: 'GraphQL',
      type: 'graphql',
      description: 'Auto-generated GraphQL API from model registry (dev mode)',
      info: {
        sdlExcerpt: 'type Query {\n  {tableName}(id: ID!): {ClassName}\n  all_{tableName}(limit: Int, offset: Int, where: JSON, orderBy: String): [{ClassName}!]!\n  {tableName}_count(where: JSON): Int!\n}\n\ntype Mutation {\n  create_{tableName}(input: JSON!): {ClassName}\n  update_{tableName}(id: ID!, input: JSON!): {ClassName}\n  delete_{tableName}(id: ID!): Boolean\n}',
        customScalars: ['JSON', 'Date', 'DateTime'],
        notes: 'Schema is auto-generated from ModelRegistry. Types, queries, and mutations are built dynamically for every registered model. The schema is cached and invalidated when models change.',
      },
      endpoints: [
        {
          method: 'POST', path: '/api/dev/graphql', description: 'Execute a GraphQL query or mutation', auth: false,
          requestBody: { contentType: 'application/json', example: '{ "query": "{ all_companies(limit: 10) { id, name } }", "variables": {}, "operationName": "" }' },
          response: { status: 200, example: '{ "success": true, "data": { "all_companies": [...] }, "errors": [...] }' },
        },
        {
          method: 'GET', path: '/api/dev/graphql/schema', description: 'Get the full GraphQL schema in SDL format', auth: false,
          response: { status: 200, example: '{ "success": true, "schema": "type Query { ... }" }' },
        },
      ],
    })

    // --- WebSocket ---
    categories.push({
      name: 'WebSocket',
      type: 'websocket',
      description: 'Real-time communication via Socket.IO',
      info: {
        transport: 'Socket.IO (WebSocket + polling fallback)',
        path: '/socket.io',
        authMethod: 'JWT token via socket.handshake.auth.token',
        rooms: [
          { pattern: 'user:{userId}', description: 'Auto-joined on connection. Each user gets a private room.' },
        ],
        events: [
          { name: 'notification:new', direction: 'server→client', description: 'New notification created for user' },
          { name: 'notification:read', direction: 'server→client', description: 'Notification marked as read' },
          { name: 'notification:all_read', direction: 'server→client', description: 'All notifications marked as read' },
        ],
        serverMethods: [
          { name: 'emitToUser(userId, event, data)', description: 'Emit to a specific user room' },
          { name: 'emitToUsers(userIds, event, data)', description: 'Emit to multiple user rooms' },
          { name: 'broadcast(event, data)', description: 'Emit to all connected clients' },
        ],
        connectionExample: "import { io } from 'socket.io-client'\nconst socket = io('/', {\n  path: '/socket.io',\n  auth: { token: 'jwt...' },\n  transports: ['websocket', 'polling']\n})\nsocket.on('notification:new', (data) => console.log(data))",
      },
      endpoints: [
        { method: 'WS', path: '/socket.io', description: 'Socket.IO connection endpoint (WebSocket upgrade)', auth: true },
      ],
    })

    // --- Webhooks ---
    categories.push({
      name: 'Webhooks',
      type: 'webhook',
      description: 'Outbound HTTP webhooks triggered by EventBus events',
      info: {
        eventPatterns: [
          { pattern: '*', description: 'All events' },
          { pattern: 'users:*', description: 'All user events (created, updated, deleted)' },
          { pattern: '*:created', description: 'All create events across all models' },
          { pattern: 'crm_leads:updated', description: 'Exact event match' },
        ],
        signing: {
          algorithm: 'HMAC-SHA256',
          header: 'X-Webhook-Signature',
          format: 'sha256={hex_digest}',
          note: 'Computed over the raw JSON request body using the webhook secret',
        },
        headers: [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'User-Agent', value: 'Buildlish-ERP-Webhook/1.0' },
          { name: 'X-Webhook-Event', value: '{eventName}' },
          { name: 'X-Webhook-ID', value: '{webhookId}' },
          { name: 'X-Webhook-Timestamp', value: '{ISO 8601}' },
          { name: 'X-Webhook-Signature', value: 'sha256={hmac} (when secret is set)' },
        ],
        payload: '{\n  "event": "users:created",\n  "timestamp": "2026-03-08T12:00:00.000Z",\n  "data": { "...record" },\n  "metadata": {\n    "webhookId": "uuid",\n    "tenantId": "uuid",\n    "userId": "uuid"\n  }\n}',
        retry: { maxRetries: 3, strategy: 'Exponential backoff', formula: 'retryDelay × 2^(attempt-2)', defaultDelay: '5000ms' },
        domainFiltering: 'Optional domain expression on webhook record to filter which records trigger delivery',
      },
      endpoints: [
        { method: 'POST', path: '/api/v1/webhooks', description: 'Create a webhook subscription', auth: true, requestBody: { contentType: 'application/json', example: '{ "name": "", "url": "", "events": ["users:*"], "secret": "", "headers": {}, "domain": [], "maxRetries": 3, "timeoutMs": 30000 }' }, response: { status: 201, example: '{ "success": true, "data": { "id": "", "name": "", "url": "", "events": [], "isActive": true } }' } },
        { method: 'GET', path: '/api/v1/webhooks', description: 'List all webhooks', auth: true },
        { method: 'GET', path: '/api/v1/webhooks/:id', description: 'Get webhook details', auth: true },
        { method: 'PUT', path: '/api/v1/webhooks/:id', description: 'Update a webhook', auth: true },
        { method: 'DELETE', path: '/api/v1/webhooks/:id', description: 'Delete a webhook', auth: true },
        { method: 'POST', path: '/api/v1/webhooks/action/test_webhook', description: 'Send a test event to a webhook', auth: true, requestBody: { contentType: 'application/json', example: '{ "ids": ["webhook-uuid"] }' } },
        { method: 'GET', path: '/api/v1/webhook_deliveries', description: 'List webhook delivery logs', auth: true },
        { method: 'POST', path: '/api/v1/webhook_deliveries/action/retry_delivery', description: 'Retry a failed delivery', auth: true },
      ],
    })

    // --- Notifications ---
    categories.push({
      name: 'Notifications',
      type: 'notification',
      description: 'Multi-channel notification system (in-app, email, SMS, push)',
      info: {
        channels: [
          { name: 'in_app', description: 'In-application notification via WebSocket + DB' },
          { name: 'email', description: 'Email via SMTP (configurable sender)' },
          { name: 'sms', description: 'SMS via configurable provider' },
          { name: 'push', description: 'Push notifications via configurable provider' },
        ],
        serviceApi: [
          { method: 'NotifyService.send({ template, recipients, context?, channels? })', description: 'Send using a template code' },
          { method: 'NotifyService.sendDirect({ recipients, channels, subject, body })', description: 'Send without a template' },
        ],
        templates: 'Templates stored in notify_templates table. Use {{variable}} for interpolation. Each template defines default channels and category.',
        preferences: 'User preferences per category per channel stored in notify_preferences. Users can opt out of specific channels.',
      },
      endpoints: [
        { method: 'GET', path: '/api/v1/notify_templates', description: 'List notification templates', auth: true },
        { method: 'POST', path: '/api/v1/notify_templates', description: 'Create a notification template', auth: true },
        { method: 'GET', path: '/api/v1/notify_logs', description: 'List notification delivery logs', auth: true },
        { method: 'GET', path: '/api/v1/notify_preferences', description: 'List user notification preferences', auth: true },
        { method: 'PUT', path: '/api/v1/notify_preferences/:id', description: 'Update notification preference', auth: true },
      ],
    })

    // --- Queue ---
    categories.push({
      name: 'Queue',
      type: 'queue',
      description: 'Async job queue with PostgreSQL SKIP LOCKED',
      info: {
        jobTypes: [
          { type: 'server_action', description: 'Call a model server action via API' },
          { type: 'email', description: 'Send email via mail API' },
          { type: 'report', description: 'Generate a report via print API' },
          { type: 'webhook', description: 'POST to an external HTTP endpoint' },
          { type: 'import', description: 'Import data from file' },
          { type: 'export', description: 'Export data to file' },
          { type: 'custom', description: 'Custom handler via QueueProcessor.registerHandler()' },
        ],
        statuses: ['pending', 'processing', 'completed', 'failed', 'dead', 'cancelled'],
        features: [
          'Atomic job claiming via SELECT ... FOR UPDATE SKIP LOCKED',
          'Priority-based ordering (lower number = higher priority)',
          'Exponential backoff retry with configurable maxAttempts',
          'Scheduled execution via scheduledAt field',
          'Worker heartbeat every 30s',
          'Configurable concurrency per worker (default: 5)',
        ],
        enqueueApi: 'QueueProcessor.enqueue({ name, jobType, payload, queue?, priority?, maxAttempts?, scheduledAt?, targetModel?, targetAction? })',
      },
      endpoints: [
        { method: 'GET', path: '/api/v1/queue_jobs', description: 'List queue jobs with status/type filters', auth: true },
        { method: 'POST', path: '/api/v1/queue_jobs', description: 'Enqueue a new job', auth: true, requestBody: { contentType: 'application/json', example: '{ "name": "", "jobType": "server_action", "payload": {}, "queue": "default", "priority": 10, "maxAttempts": 3 }' } },
        { method: 'POST', path: '/api/v1/queue_jobs/action/retry_job', description: 'Retry failed/dead jobs', auth: true },
        { method: 'POST', path: '/api/v1/queue_jobs/action/cancel_job', description: 'Cancel pending jobs', auth: true },
        { method: 'GET', path: '/api/v1/queue_workers', description: 'List active queue workers', auth: true },
      ],
    })

    // --- Cron ---
    categories.push({
      name: 'Cron',
      type: 'cron',
      description: 'Scheduled job execution with cron expressions',
      info: {
        cronSyntax: {
          format: 'minute hour day_of_month month day_of_week',
          examples: [
            { expression: '*/5 * * * *', description: 'Every 5 minutes' },
            { expression: '0 9 * * 1-5', description: 'Weekdays at 9:00 AM' },
            { expression: '0 0 1 * *', description: 'First day of every month at midnight' },
            { expression: '30 2 * * 0', description: 'Sundays at 2:30 AM' },
          ],
          supported: 'Wildcard (*), exact number, comma-separated (1,5,10), ranges (1-5), steps (*/5, 1-10/2)',
        },
        jobTypes: [
          { type: 'server_action', description: 'Call POST /api/v1/{model}/action/{method}' },
          { type: 'api_call', description: 'Call an arbitrary HTTP endpoint' },
          { type: 'webhook', description: 'POST to an external webhook URL' },
        ],
        tickInterval: '60 seconds',
        notes: 'Lightweight scheduler using setInterval. No Redis dependency. Accuracy ±1 minute.',
      },
      endpoints: [
        { method: 'GET', path: '/api/v1/cron_jobs', description: 'List all cron jobs', auth: true },
        { method: 'POST', path: '/api/v1/cron_jobs', description: 'Create a cron job', auth: true, requestBody: { contentType: 'application/json', example: '{ "name": "", "code": "", "schedule": "*/5 * * * *", "jobType": "server_action", "targetModel": "", "targetAction": "", "enabled": true }' } },
        { method: 'POST', path: '/api/v1/cron_jobs/action/run_now', description: 'Execute a job immediately', auth: true },
        { method: 'POST', path: '/api/v1/cron_jobs/action/toggle_enabled', description: 'Toggle job enabled/disabled', auth: true },
        { method: 'GET', path: '/api/v1/cron_job_logs', description: 'View cron execution logs', auth: true },
      ],
    })

    // --- Batch API ---
    categories.push({
      name: 'Batch API',
      type: 'batch',
      description: 'Execute multiple heterogeneous API calls in a single HTTP request',
      info: {
        maxRequests: 50,
        executionModes: [
          { mode: 'parallel', description: 'All requests execute concurrently (default)' },
          { mode: 'sequential', description: 'Requests execute in order, supports dependsOn for chaining' },
        ],
        refResolution: {
          syntax: '$ref:requestId.path.to.value',
          description: 'Reference results from earlier requests in the batch. Use with dependsOn for chaining.',
          example: '$ref:1.data.id — resolves to the id field of request 1\'s response data',
        },
      },
      endpoints: [
        {
          method: 'POST', path: '/api/v1/batch', description: 'Execute a batch of API requests', auth: true,
          requestBody: {
            contentType: 'application/json',
            example: '{ "requests": [{ "id": "1", "method": "GET", "path": "/api/v1/users/UUID" }, { "id": "2", "method": "POST", "path": "/api/v1/orders", "body": { "customerId": "$ref:1.data.id" }, "dependsOn": ["1"] }], "sequential": false }',
          },
          response: { status: 200, example: '{ "success": true, "responses": [{ "id": "1", "status": 200, "body": {...} }, { "id": "2", "status": 201, "body": {...} }] }' },
        },
      ],
    })

    // --- JSON-RPC 2.0 ---
    categories.push({
      name: 'JSON-RPC 2.0',
      type: 'jsonrpc',
      description: 'JSON-RPC 2.0 protocol for programmatic API access',
      info: {
        spec: 'https://www.jsonrpc.org/specification',
        methodFormat: 'model.operation (e.g., users.findAll, orders.create, orders.action.confirm)',
        operations: ['findAll', 'findById', 'create', 'update', 'delete', 'count', 'search', 'aggregate', 'onchange', 'action.<method>'],
        batchSupport: 'Send an array of JSON-RPC requests for batch execution (max 50)',
        notifications: 'Omit the id field for fire-and-forget calls (no response returned)',
        errorCodes: {
          '-32700': 'Parse error',
          '-32600': 'Invalid request',
          '-32601': 'Method not found',
          '-32602': 'Invalid params',
          '-32603': 'Internal error',
        },
      },
      endpoints: [
        {
          method: 'POST', path: '/api/v1/rpc', description: 'Execute JSON-RPC 2.0 call(s)', auth: true,
          requestBody: {
            contentType: 'application/json',
            example: '{ "jsonrpc": "2.0", "method": "users.findAll", "params": { "domain": [["status","=","active"]], "limit": 10 }, "id": 1 }',
          },
          response: { status: 200, example: '{ "jsonrpc": "2.0", "result": { "success": true, "data": [...] }, "id": 1 }' },
        },
        { method: 'GET', path: '/api/v1/rpc/methods', description: 'List all available RPC methods', auth: true },
      ],
    })

    // --- Server-Sent Events ---
    categories.push({
      name: 'Server-Sent Events',
      type: 'sse',
      description: 'Real-time event streaming for model changes',
      info: {
        protocol: 'Server-Sent Events (SSE) — one-way server-to-client streaming over HTTP',
        authentication: 'Token via ?token=JWT query parameter or Authorization header',
        subscriptions: '?subscribe=orders,invoices for specific models, or ?subscribe=* for all',
        eventTypes: [
          { event: 'connected', description: 'Initial connection confirmation with clientId' },
          { event: 'record:created', description: 'A new record was created' },
          { event: 'record:updated', description: 'A record was updated' },
          { event: 'record:deleted', description: 'A record was deleted' },
          { event: 'heartbeat', description: 'Keepalive sent every 30 seconds' },
        ],
        reconnection: 'Supports Last-Event-ID header for automatic reconnection',
        tenantIsolation: 'Events are filtered by tenant — users only see events from their own context',
      },
      endpoints: [
        { method: 'GET', path: '/api/v1/events/stream', description: 'Open SSE stream (long-lived connection)', auth: true },
        { method: 'GET', path: '/api/v1/events/clients', description: 'List currently connected SSE clients', auth: true },
      ],
    })

    // --- OAuth2 Provider ---
    categories.push({
      name: 'OAuth2 / OIDC',
      type: 'oauth2',
      description: 'OAuth2 authorization server for external application integrations',
      info: {
        grantTypes: [
          { type: 'authorization_code', description: 'Standard web application flow with user consent' },
          { type: 'client_credentials', description: 'Service-to-service authentication (no user interaction)' },
          { type: 'refresh_token', description: 'Rotate access and refresh tokens' },
        ],
        pkceSupport: 'PKCE (S256 and plain) supported for public clients',
        tokenExpiry: { access: '1 hour', refresh: '30 days', authCode: '10 minutes' },
        scopes: ['read', 'write', 'admin', 'read:<model>', 'write:<model>'],
        clientTypes: ['confidential (server-side)', 'public (SPA/mobile)'],
        tokenFormat: 'JWT signed with same secret as session tokens — works transparently with existing API auth',
      },
      endpoints: [
        { method: 'POST', path: '/api/oauth2/token', description: 'Exchange credentials for access token', auth: false,
          requestBody: { contentType: 'application/json', example: '{ "grant_type": "client_credentials", "scope": "read write" }' },
          response: { status: 200, example: '{ "access_token": "jwt...", "token_type": "Bearer", "expires_in": 3600, "scope": "read write" }' },
        },
        { method: 'GET', path: '/api/oauth2/authorize', description: 'Start authorization code flow (returns client info for consent screen)', auth: false },
        { method: 'POST', path: '/api/oauth2/authorize/confirm', description: 'User approves authorization, generates auth code', auth: true },
        { method: 'POST', path: '/api/oauth2/revoke', description: 'Revoke an access or refresh token (RFC 7009)', auth: false },
        { method: 'GET', path: '/api/oauth2/tokeninfo', description: 'Token introspection — check if token is active', auth: false },
      ],
    })

    const totalEndpoints = categories.reduce((sum: number, c: any) => sum + c.endpoints.length, 0)

    res.json({
      success: true,
      data: {
        title: 'Buildlish REST API',
        version: '1.0.0',
        basePath: '/api/v1',
        totalEndpoints,
        categories,
      },
    })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

export default router
