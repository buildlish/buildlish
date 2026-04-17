import { logger } from '@buildlish/core'

// ── Types ────────────────────────────────────────────────────────────

export interface InferredField {
  name: string
  type: string           // Buildlish field type
  required: boolean
  label: string
  reference?: string     // If detected as FK
  enum?: string[]        // If detected as enum
  sample?: any           // Sample value
}

export interface InferredModel {
  name: string           // PascalCase class name
  tableName: string      // snake_case table name
  endpoint: string       // API endpoint this came from
  fields: InferredField[]
  sampleData: any[]
  relationships: Array<{ field: string; targetModel: string; type: 'many2one' | 'one2many' }>
}

export interface InferenceResult {
  models: InferredModel[]
  baseUrl: string
  authType: string
  stats: { endpoints: number; fields: number; relationships: number }
}

interface InferOptions {
  baseUrl: string
  endpoints: string[]
  headers?: Record<string, string>
  authType?: string
  token?: string
  apiKey?: string
  apiKeyHeader?: string
}

// ── ApiInferencer ────────────────────────────────────────────────────

export class ApiInferencer {

  // ── Public: Infer models from REST endpoints ─────────────────────

  /**
   * Infer models from a REST API by fetching sample data from endpoints.
   * Handles common response wrappers (data, results, items, records, etc.)
   * and produces Buildlish-compatible field definitions.
   */
  static async inferFromRest(options: InferOptions): Promise<InferenceResult> {
    const { baseUrl, endpoints, authType, token, apiKey, apiKeyHeader } = options
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Buildlish-Inferencer/1.0',
      ...options.headers,
    }

    // Apply authentication
    if (authType === 'bearer_token' && token) {
      headers['Authorization'] = `Bearer ${token}`
    } else if (authType === 'basic' && token) {
      headers['Authorization'] = `Basic ${token}`
    } else if (authType === 'api_key' && apiKey) {
      headers[apiKeyHeader || 'X-API-Key'] = apiKey
    }

    const models: InferredModel[] = []

    for (const endpoint of endpoints) {
      try {
        const url = `${baseUrl.replace(/\/$/, '')}${endpoint}`
        logger.info(`Inferencer: Fetching ${url}`)

        const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) })
        if (!res.ok) {
          logger.warn(`Inferencer: ${endpoint} returned ${res.status}`)
          continue
        }

        const contentType = res.headers.get('content-type') || ''
        if (!contentType.includes('json')) {
          logger.warn(`Inferencer: ${endpoint} returned non-JSON content type: ${contentType}`)
          continue
        }

        const json = await res.json()

        // Extract the data array — handle common response wrappers
        const records = this.extractRecords(json)

        if (records.length === 0) {
          logger.warn(`Inferencer: ${endpoint} returned no usable records`)
          continue
        }

        // Infer model name from endpoint
        const modelName = this.endpointToModelName(endpoint)
        const tableName = this.endpointToTableName(endpoint)

        // Infer fields from all records (merge field info across records for better coverage)
        const fields = this.inferFields(records)

        // Detect relationships from field names
        const relationships = this.inferRelationships(fields, endpoints)

        models.push({
          name: modelName,
          tableName,
          endpoint,
          fields,
          sampleData: records.slice(0, 3),
          relationships,
        })

        logger.info(`Inferencer: Inferred model "${modelName}" with ${fields.length} fields from ${endpoint}`)
      } catch (e: any) {
        logger.warn(`Inferencer: Failed to fetch ${endpoint}: ${e.message}`)
      }
    }

    // Cross-reference relationships between models
    this.crossReferenceModels(models)

    const totalFields = models.reduce((sum, m) => sum + m.fields.length, 0)
    const totalRels = models.reduce((sum, m) => sum + m.relationships.length, 0)

    return {
      models,
      baseUrl,
      authType: authType || 'none',
      stats: { endpoints: models.length, fields: totalFields, relationships: totalRels },
    }
  }

  // ── Public: Auto-discover endpoints ──────────────────────────────

  /**
   * Auto-discover endpoints by trying common REST patterns.
   * First attempts to find an OpenAPI / Swagger spec, then falls back
   * to probing well-known resource names with HEAD requests.
   */
  static async discoverEndpoints(baseUrl: string, headers: Record<string, string>): Promise<string[]> {
    const discovered: string[] = []

    // Phase 1: Try fetching OpenAPI / Swagger spec
    const specUrls = [
      '/openapi.json',
      '/swagger.json',
      '/api-docs',
      '/docs/api.json',
      '/v1/openapi.json',
      '/api/v1/openapi.json',
      '/api/openapi.json',
      '/.well-known/openapi.json',
    ]

    for (const specUrl of specUrls) {
      try {
        const res = await fetch(`${baseUrl}${specUrl}`, {
          headers: { ...headers, 'Accept': 'application/json' },
          signal: AbortSignal.timeout(5000),
        })
        if (res.ok) {
          const spec = await res.json()
          if (spec.paths) {
            // Extract GET list endpoints from OpenAPI spec
            for (const [path, methods] of Object.entries(spec.paths as Record<string, any>)) {
              if (methods.get && !path.includes('{') && !path.includes(':')) {
                discovered.push(path)
              }
            }
            if (discovered.length > 0) {
              logger.info(`Inferencer: Discovered ${discovered.length} endpoints from OpenAPI spec at ${specUrl}`)
              return discovered
            }
          }
        }
      } catch { /* continue to next spec url */ }
    }

    // Phase 2: Try to detect if there is a versioned API prefix
    const prefixes = ['', '/api', '/api/v1', '/api/v2', '/v1', '/v2']
    let workingPrefix = ''

    for (const prefix of prefixes) {
      try {
        const res = await fetch(`${baseUrl}${prefix}`, {
          headers,
          signal: AbortSignal.timeout(3000),
        })
        if (res.ok) {
          const json = await res.json().catch(() => null)
          // Some APIs return a list of resources at the root
          if (json && typeof json === 'object' && !Array.isArray(json)) {
            const keys = Object.keys(json)
            // If the root returns URLs or resource names, use those
            const urlKeys = keys.filter(k =>
              typeof json[k] === 'string' && (json[k].startsWith('/') || json[k].startsWith('http'))
            )
            if (urlKeys.length > 2) {
              for (const key of urlKeys) {
                const url = json[key] as string
                const path = url.startsWith('http') ? new URL(url).pathname : url
                discovered.push(path)
              }
              if (discovered.length > 0) return discovered
            }
          }
          workingPrefix = prefix
          break
        }
      } catch { /* continue */ }
    }

    // Phase 3: Probe common resource names
    const commonResources = [
      '/users', '/products', '/orders', '/customers', '/invoices', '/items',
      '/posts', '/comments', '/categories', '/tags', '/pages', '/events',
      '/tasks', '/projects', '/teams', '/members', '/contacts', '/leads',
      '/tickets', '/articles', '/companies', '/accounts', '/transactions',
      '/employees', '/departments', '/roles', '/groups', '/files', '/media',
      '/notifications', '/messages', '/channels', '/subscriptions', '/plans',
      '/payments', '/addresses', '/reviews', '/ratings', '/inventory',
      '/warehouses', '/shipments', '/returns', '/coupons', '/discounts',
    ]

    // Run probes in parallel batches of 10 for speed
    const batchSize = 10
    for (let i = 0; i < commonResources.length; i += batchSize) {
      const batch = commonResources.slice(i, i + batchSize)
      const results = await Promise.allSettled(
        batch.map(async (resource) => {
          const path = `${workingPrefix}${resource}`
          const res = await fetch(`${baseUrl}${path}`, {
            method: 'HEAD',
            headers,
            signal: AbortSignal.timeout(3000),
          })
          if (res.ok) return path
          // Some servers don't support HEAD — try GET with small limit
          if (res.status === 405) {
            const getRes = await fetch(`${baseUrl}${path}?limit=1&per_page=1`, {
              headers,
              signal: AbortSignal.timeout(3000),
            })
            if (getRes.ok) return path
          }
          return null
        })
      )

      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          discovered.push(result.value)
        }
      }
    }

    logger.info(`Inferencer: Discovered ${discovered.length} endpoints via probing`)
    return discovered
  }

  // ── Private: Extract records from API response ───────────────────

  /**
   * Extract an array of records from common API response formats.
   * Handles: bare arrays, { data: [] }, { results: [] }, { items: [] },
   * pagination wrappers, GraphQL-style { data: { nodes: [] } }, etc.
   */
  private static extractRecords(json: any): any[] {
    if (Array.isArray(json)) {
      return json
    }

    if (json && typeof json === 'object') {
      // Direct array properties — ordered by popularity
      const arrayKeys = ['data', 'results', 'items', 'records', 'entries', 'rows', 'objects', 'content', 'list', 'nodes', 'edges']
      for (const key of arrayKeys) {
        if (Array.isArray(json[key])) {
          return json[key]
        }
      }

      // Nested: data.items, data.results, data.nodes (common in GraphQL or paginated APIs)
      if (json.data && typeof json.data === 'object' && !Array.isArray(json.data)) {
        for (const key of arrayKeys) {
          if (Array.isArray(json.data[key])) {
            return json.data[key]
          }
        }
      }

      // GraphQL edges pattern: { data: { edges: [{ node: {...} }] } }
      if (json.data?.edges && Array.isArray(json.data.edges)) {
        const nodes = json.data.edges
          .filter((e: any) => e && e.node)
          .map((e: any) => e.node)
        if (nodes.length > 0) return nodes
      }

      // _embedded (HAL format)
      if (json._embedded && typeof json._embedded === 'object') {
        const embeddedKeys = Object.keys(json._embedded)
        if (embeddedKeys.length === 1 && Array.isArray(json._embedded[embeddedKeys[0]])) {
          return json._embedded[embeddedKeys[0]]
        }
      }

      // Single object response — wrap it
      const keys = Object.keys(json)
      const nonMetaKeys = keys.filter(k => !['meta', 'pagination', 'links', '_links', 'total', 'count', 'page', 'per_page', 'status', 'success', 'message', 'error'].includes(k))
      if (nonMetaKeys.length > 2) {
        // Looks like a single record
        return [json]
      }
    }

    return []
  }

  // ── Private: Infer fields from records ───────────────────────────

  /**
   * Infer fields from an array of records by merging type information
   * across all records for maximum coverage.
   */
  private static inferFields(records: any[]): InferredField[] {
    const fieldMap = new Map<string, {
      types: Set<string>
      values: any[]
      nullCount: number
      totalCount: number
      maxLength: number
      isArray: boolean
      isObject: boolean
    }>()

    for (const record of records) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) continue

      for (const [key, value] of Object.entries(record)) {
        if (!fieldMap.has(key)) {
          fieldMap.set(key, {
            types: new Set(),
            values: [],
            nullCount: 0,
            totalCount: 0,
            maxLength: 0,
            isArray: false,
            isObject: false,
          })
        }
        const info = fieldMap.get(key)!
        info.totalCount++

        if (value === null || value === undefined) {
          info.nullCount++
        } else {
          const jsType = typeof value
          info.types.add(jsType)

          if (Array.isArray(value)) {
            info.isArray = true
          } else if (jsType === 'object') {
            info.isObject = true
          }

          if (jsType === 'string') {
            info.maxLength = Math.max(info.maxLength, (value as string).length)
          }

          // Keep up to 30 sample values for better enum/pattern detection
          if (info.values.length < 30) {
            info.values.push(value)
          }
        }
      }
    }

    const fields: InferredField[] = []

    for (const [name, info] of fieldMap) {
      const required = info.nullCount === 0 && info.totalCount === records.length
      const label = this.fieldNameToLabel(name)
      const { type, enumValues, isReference } = this.inferFieldType(name, info.types, info.values, info.maxLength, info.isArray, info.isObject)

      const field: InferredField = {
        name,
        type,
        required,
        label,
        sample: info.values[0] ?? null,
      }

      if (enumValues && enumValues.length > 0) field.enum = enumValues
      if (isReference) field.reference = this.guessReferenceTable(name)

      fields.push(field)
    }

    // Sort: id first, then required fields, then alphabetical
    fields.sort((a, b) => {
      if (a.name === 'id' || a.name === '_id') return -1
      if (b.name === 'id' || b.name === '_id') return 1
      if (a.required && !b.required) return -1
      if (!a.required && b.required) return 1
      return a.name.localeCompare(b.name)
    })

    return fields
  }

  // ── Private: Infer Buildlish field type ──────────────────────────

  /**
   * Comprehensive field type inference using field name patterns,
   * JS types, and value analysis.
   */
  private static inferFieldType(
    name: string,
    types: Set<string>,
    values: any[],
    maxLength: number,
    isArray: boolean,
    isObject: boolean,
  ): { type: string; enumValues?: string[]; isReference?: boolean } {

    const nameLower = name.toLowerCase()
    const nonNullValues = values.filter(v => v !== null && v !== undefined)

    // ── 1. ID fields ──────────────────────────────────────────────
    if (nameLower === 'id' || nameLower === '_id') {
      const sample = nonNullValues[0]
      if (typeof sample === 'string' && this.isUuidLike(sample)) return { type: 'uuid' }
      if (typeof sample === 'number') return { type: 'integer' }
      return { type: 'string' }
    }

    // ── 2. Foreign key detection ──────────────────────────────────
    if (this.isForeignKeyName(nameLower)) {
      return { type: 'many2one', isReference: true }
    }

    // ── 3. Boolean patterns ───────────────────────────────────────
    if (types.has('boolean') && types.size === 1) {
      return { type: 'boolean' }
    }
    if (nameLower.startsWith('is_') || nameLower.startsWith('has_') ||
        nameLower.startsWith('can_') || nameLower.startsWith('should_') ||
        nameLower.startsWith('allow_') || nameLower.startsWith('enable_') ||
        nameLower === 'active' || nameLower === 'enabled' || nameLower === 'verified' ||
        nameLower === 'published' || nameLower === 'archived' || nameLower === 'deleted') {
      if (types.has('boolean') || nonNullValues.every(v => v === true || v === false || v === 0 || v === 1)) {
        return { type: 'boolean' }
      }
    }

    // ── 4. Email ──────────────────────────────────────────────────
    if (nameLower.includes('email') || nameLower === 'e_mail') {
      return { type: 'email' }
    }
    if (types.has('string') && nonNullValues.length > 0) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (nonNullValues.every(v => typeof v === 'string' && emailPattern.test(v))) {
        return { type: 'email' }
      }
    }

    // ── 5. Phone ──────────────────────────────────────────────────
    if (nameLower.includes('phone') || nameLower.includes('tel') ||
        nameLower.includes('fax') || nameLower.includes('mobile') ||
        nameLower === 'cell') {
      return { type: 'phone' }
    }

    // ── 6. URL ────────────────────────────────────────────────────
    if (nameLower.includes('url') || nameLower.includes('link') ||
        nameLower.includes('website') || nameLower.includes('homepage') ||
        nameLower === 'href' || nameLower === 'uri') {
      return { type: 'url' }
    }
    if (types.has('string') && nonNullValues.length > 0) {
      if (nonNullValues.every(v => typeof v === 'string' && /^https?:\/\//.test(v))) {
        return { type: 'url' }
      }
    }

    // ── 7. Image / Avatar / Photo URLs ────────────────────────────
    if (nameLower.includes('image') || nameLower.includes('avatar') ||
        nameLower.includes('photo') || nameLower.includes('logo') ||
        nameLower.includes('thumbnail') || nameLower.includes('icon') ||
        nameLower.includes('picture') || nameLower.includes('banner')) {
      return { type: 'url' }
    }

    // ── 8. Password / Secret ──────────────────────────────────────
    if (nameLower.includes('password') || nameLower.includes('secret') ||
        nameLower.includes('token') || nameLower.includes('api_key') ||
        nameLower.includes('private_key')) {
      return { type: 'password' }
    }

    // ── 9. Color ──────────────────────────────────────────────────
    if (nameLower.includes('color') || nameLower.includes('colour')) {
      return { type: 'color' }
    }
    if (types.has('string') && nonNullValues.length > 0) {
      if (nonNullValues.every(v => typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v))) {
        return { type: 'color' }
      }
    }

    // ── 10. Money / Currency ──────────────────────────────────────
    if (nameLower.includes('amount') || nameLower.includes('price') ||
        nameLower.includes('cost') || nameLower.includes('total') ||
        nameLower.includes('subtotal') || nameLower.includes('tax') ||
        nameLower.includes('discount') || nameLower.includes('fee') ||
        nameLower.includes('balance') || nameLower.includes('salary') ||
        nameLower.includes('revenue') || nameLower.includes('budget') ||
        nameLower.includes('payment') || nameLower.includes('charge')) {
      if (types.has('number') || types.has('string')) {
        return { type: 'money' }
      }
    }

    // ── 11. Rating ────────────────────────────────────────────────
    if (nameLower.includes('rating') || nameLower.includes('stars') || nameLower === 'score') {
      if (types.has('number') && nonNullValues.every(v => typeof v === 'number' && v >= 0 && v <= 10)) {
        return { type: 'rating' }
      }
    }

    // ── 12. Date / DateTime / Time ────────────────────────────────
    if (nameLower.endsWith('_at') || nameLower.endsWith('At') ||
        nameLower.includes('date') || nameLower.includes('timestamp') ||
        nameLower === 'created' || nameLower === 'updated' || nameLower === 'deleted' ||
        nameLower === 'expires' || nameLower === 'expired' || nameLower === 'published' ||
        nameLower === 'modified' || nameLower === 'since' || nameLower === 'until' ||
        nameLower.endsWith('_on') || nameLower.endsWith('On')) {
      return this.inferDateTimeType(nonNullValues)
    }
    // Also check by value patterns even if name does not suggest a date
    if (types.has('string') && types.size === 1 && nonNullValues.length > 0) {
      if (nonNullValues.every(v => typeof v === 'string' && this.isIsoDateTimeLike(v))) {
        return { type: 'datetime' }
      }
      if (nonNullValues.every(v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v))) {
        return { type: 'date' }
      }
    }

    // ── 13. Time-only ─────────────────────────────────────────────
    if (nameLower.includes('time') && !nameLower.includes('timestamp') && !nameLower.includes('datetime')) {
      if (nonNullValues.some(v => typeof v === 'string' && /^\d{2}:\d{2}/.test(v))) {
        return { type: 'time' }
      }
    }

    // ── 14. HTML content ──────────────────────────────────────────
    if (nameLower.includes('html') || nameLower === 'body' ||
        nameLower === 'content' || nameLower === 'rich_text' ||
        nameLower === 'description_html' || nameLower === 'body_html') {
      if (nonNullValues.some(v => typeof v === 'string' && /<[a-z][\s\S]*>/i.test(v))) {
        return { type: 'html' }
      }
    }
    // Check if any string value contains HTML tags even without a name hint
    if (types.has('string') && nonNullValues.length > 0) {
      const htmlCount = nonNullValues.filter(v => typeof v === 'string' && /<\/?[a-z][\s\S]*>/i.test(v) && v.length > 50).length
      if (htmlCount > nonNullValues.length * 0.5) {
        return { type: 'html' }
      }
    }

    // ── 15. Slug ──────────────────────────────────────────────────
    if (nameLower === 'slug' || nameLower === 'handle' || nameLower === 'permalink') {
      return { type: 'slug' }
    }

    // ── 16. UUID (by value) ───────────────────────────────────────
    if (types.has('string') && types.size === 1 && nonNullValues.length > 0) {
      if (nonNullValues.every(v => typeof v === 'string' && this.isUuidLike(v))) {
        return { type: 'uuid' }
      }
    }

    // ── 17. IP Address ────────────────────────────────────────────
    if (nameLower.includes('ip') || nameLower === 'ip_address' || nameLower === 'ipaddress') {
      return { type: 'string' }
    }

    // ── 18. Number types ──────────────────────────────────────────
    if (types.has('number') && !types.has('string') && !types.has('boolean')) {
      // Percentage
      if (nameLower.includes('percent') || nameLower.includes('pct') || nameLower.includes('ratio')) {
        return { type: 'float' }
      }
      // Count / Quantity — integer
      if (nameLower.includes('count') || nameLower.includes('qty') ||
          nameLower.includes('quantity') || nameLower.includes('number') ||
          nameLower.includes('num_') || nameLower.startsWith('n_') ||
          nameLower === 'age' || nameLower === 'size' || nameLower === 'position' ||
          nameLower === 'sequence' || nameLower === 'order' || nameLower === 'priority' ||
          nameLower === 'level' || nameLower === 'index' || nameLower === 'rank') {
        return { type: 'integer' }
      }

      if (nonNullValues.every(v => typeof v === 'number' && Number.isInteger(v))) {
        return { type: 'integer' }
      }
      return { type: 'float' }
    }

    // ── 19. Arrays → one2many or JSON ─────────────────────────────
    if (isArray) {
      const arrayValues = nonNullValues.filter(v => Array.isArray(v))
      if (arrayValues.length > 0) {
        const first = arrayValues[0] as any[]
        // Array of objects → likely a one2many or embedded relationship
        if (first.length > 0 && typeof first[0] === 'object' && first[0] !== null && !Array.isArray(first[0])) {
          return { type: 'jsonb' }
        }
        // Array of strings → tags / many2many
        if (first.every((v: any) => typeof v === 'string')) {
          return { type: 'jsonb' }
        }
      }
      return { type: 'jsonb' }
    }

    // ── 20. Nested objects → JSON ─────────────────────────────────
    if (isObject) {
      return { type: 'jsonb' }
    }

    // ── 21. String analysis ───────────────────────────────────────
    if (types.has('string')) {
      const stringValues = nonNullValues.filter(v => typeof v === 'string') as string[]

      // Enum detection: small set of repeated values
      const uniqueValues = [...new Set(stringValues)]
      if (uniqueValues.length >= 2 && uniqueValues.length <= 15 && stringValues.length >= 3) {
        // Only treat as enum if cardinality is much lower than sample count
        if (uniqueValues.length < stringValues.length * 0.6) {
          return { type: 'selection', enumValues: uniqueValues.sort() }
        }
      }

      // Long text (> 500 chars or multi-line)
      if (maxLength > 500 || stringValues.some(v => v.includes('\n'))) {
        // Check if it looks like HTML even without name hint
        if (stringValues.some(v => /<\/?[a-z][\s\S]*>/i.test(v))) {
          return { type: 'html' }
        }
        return { type: 'text' }
      }

      // Medium text (> 200 chars)
      if (maxLength > 200) {
        return { type: 'text' }
      }

      return { type: 'string' }
    }

    // ── 22. Fallback ──────────────────────────────────────────────
    return { type: 'string' }
  }

  // ── Private: Detect date/datetime type from values ───────────────

  private static inferDateTimeType(values: any[]): { type: string } {
    if (values.length === 0) return { type: 'datetime' }

    // Check for ISO datetime strings
    for (const v of values) {
      if (typeof v === 'string') {
        if (/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return { type: 'datetime' }
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return { type: 'date' }
        if (/^\d{2}:\d{2}/.test(v)) return { type: 'time' }
      }
      if (typeof v === 'number') {
        // Unix timestamp (seconds or milliseconds)
        if (v > 1_000_000_000 && v < 2_000_000_000) return { type: 'datetime' }
        if (v > 1_000_000_000_000 && v < 2_000_000_000_000) return { type: 'datetime' }
      }
    }

    return { type: 'datetime' }
  }

  // ── Private: Relationship detection ──────────────────────────────

  /**
   * Detect relationships from field names that look like foreign keys.
   */
  private static inferRelationships(
    fields: InferredField[],
    allEndpoints: string[],
  ): Array<{ field: string; targetModel: string; type: 'many2one' | 'one2many' }> {
    const relationships: Array<{ field: string; targetModel: string; type: 'many2one' | 'one2many' }> = []

    // Normalize endpoints for matching: /api/v1/order-items → order-items
    const endpointResources = allEndpoints.map(ep => {
      const parts = ep.split('/').filter(Boolean)
      return parts[parts.length - 1] || ''
    })

    for (const field of fields) {
      if (field.type !== 'many2one' || !field.reference) continue

      // Try to match the reference to a known endpoint resource
      const refLower = field.reference.toLowerCase()
      let targetModel = this.snakeToPascal(field.reference)

      // Check if any endpoint resource matches
      for (const resource of endpointResources) {
        const resourceNorm = resource.replace(/-/g, '_').toLowerCase()
        if (resourceNorm === refLower || resourceNorm === refLower + 's' || resourceNorm + 's' === refLower) {
          targetModel = this.endpointToModelName('/' + resource)
          break
        }
      }

      relationships.push({
        field: field.name,
        targetModel,
        type: 'many2one',
      })
    }

    return relationships
  }

  /**
   * Cross-reference relationships between all discovered models.
   * Adds one2many reverse relationships and resolves FK targets to actual models.
   */
  private static crossReferenceModels(models: InferredModel[]): void {
    const modelByTable = new Map<string, InferredModel>()
    const modelByName = new Map<string, InferredModel>()

    for (const model of models) {
      // Map by both table name and by the endpoint resource slug (pluralized)
      modelByTable.set(model.tableName, model)
      modelByName.set(model.name.toLowerCase(), model)

      // Also map the raw endpoint resource name
      const resource = model.endpoint.split('/').filter(Boolean).pop() || ''
      modelByTable.set(resource.replace(/-/g, '_'), model)
    }

    for (const model of models) {
      for (const rel of model.relationships) {
        // Try to resolve target to an actual discovered model
        const targetLower = rel.targetModel.toLowerCase()
        const matched = modelByName.get(targetLower)
          || modelByTable.get(targetLower)
          || modelByTable.get(targetLower + 's')
          || modelByTable.get(targetLower.replace(/s$/, ''))

        if (matched) {
          rel.targetModel = matched.name

          // Add reverse one2many relationship on the target model
          const reverseField = `${model.name.charAt(0).toLowerCase()}${model.name.slice(1)}s`
          const alreadyHasReverse = matched.relationships.some(
            r => r.targetModel === model.name && r.type === 'one2many'
          )
          if (!alreadyHasReverse) {
            matched.relationships.push({
              field: reverseField,
              targetModel: model.name,
              type: 'one2many',
            })
          }
        }
      }
    }
  }

  // ── Private: Name conversion utilities ───────────────────────────

  /**
   * Convert endpoint path to PascalCase model name.
   * /api/v1/order-items → OrderItem
   * /users → User
   */
  static endpointToModelName(endpoint: string): string {
    // Get the last segment of the path, stripping version prefixes
    const parts = endpoint.split('/').filter(Boolean)
    let resource = parts[parts.length - 1] || 'Unknown'

    // Strip common prefixes like api, v1, v2
    if (resource.match(/^v\d+$/i) && parts.length > 1) {
      resource = parts[parts.length - 2] || resource
    }

    // Singularize: order-items → order-item
    resource = this.singularize(resource)

    // Convert to PascalCase: order-item → OrderItem, order_item → OrderItem
    return resource
      .split(/[-_]/)
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('')
  }

  /**
   * Convert endpoint path to snake_case table name with ext_ prefix.
   * /api/v1/order-items → ext_order_items
   */
  static endpointToTableName(endpoint: string): string {
    const parts = endpoint.split('/').filter(Boolean)
    let resource = parts[parts.length - 1] || 'unknown'

    // Strip version prefixes
    if (resource.match(/^v\d+$/i) && parts.length > 1) {
      resource = parts[parts.length - 2] || resource
    }

    // Normalize: order-items → order_items, OrderItems → order_items
    const tableName = resource
      .replace(/-/g, '_')
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .toLowerCase()

    return `ext_${tableName}`
  }

  /**
   * Convert a field name to a human-readable label.
   * created_at → Created At
   * firstName → First Name
   * user_id → User
   * is_active → Is Active
   */
  static fieldNameToLabel(name: string): string {
    return name
      // Insert space before uppercase letters (camelCase → camel Case)
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      // Replace underscores and hyphens with spaces
      .replace(/[_-]/g, ' ')
      // Remove trailing "id" for FK fields, but keep "Id" as part of longer words
      .replace(/\s+id$/i, '')
      // Title case each word
      .split(' ')
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ')
      .trim()
  }

  /**
   * Guess the reference table from a FK field name.
   * user_id → users
   * categoryId → categories
   * parent_id → (same table, returned as "self")
   * company_id → companies
   */
  static guessReferenceTable(fieldName: string): string {
    const nameLower = fieldName.toLowerCase()

    // Remove common FK suffixes
    let base = nameLower
      .replace(/_id$/, '')
      .replace(/Id$/, '')
      .replace(/_uuid$/, '')

    // Special cases
    if (base === 'parent' || base === 'self') return 'self'
    if (base === 'author' || base === 'creator' || base === 'owner') return 'users'
    if (base === 'assignee' || base === 'assigned_to') return 'users'
    if (base === 'manager' || base === 'supervisor') return 'users'

    // Pluralize: user → users, category → categories
    return this.pluralize(base)
  }

  // ── Private: String utilities ────────────────────────────────────

  /**
   * Basic English singularization.
   */
  private static singularize(word: string): string {
    if (word.endsWith('ies')) return word.slice(0, -3) + 'y'
    if (word.endsWith('sses')) return word.slice(0, -2)
    if (word.endsWith('ses')) return word.slice(0, -2)
    if (word.endsWith('zes')) return word.slice(0, -2)
    if (word.endsWith('xes')) return word.slice(0, -2)
    if (word.endsWith('ches')) return word.slice(0, -2)
    if (word.endsWith('shes')) return word.slice(0, -2)
    if (word.endsWith('ves')) return word.slice(0, -3) + 'f'
    if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) return word
    if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1)
    return word
  }

  /**
   * Basic English pluralization.
   */
  private static pluralize(word: string): string {
    if (word.endsWith('y') && !['ay', 'ey', 'oy', 'uy'].some(s => word.endsWith(s))) {
      return word.slice(0, -1) + 'ies'
    }
    if (word.endsWith('s') || word.endsWith('x') || word.endsWith('z') ||
        word.endsWith('ch') || word.endsWith('sh')) {
      return word + 'es'
    }
    if (word.endsWith('f')) return word.slice(0, -1) + 'ves'
    if (word.endsWith('fe')) return word.slice(0, -2) + 'ves'
    return word + 's'
  }

  /**
   * Convert snake_case to PascalCase.
   */
  private static snakeToPascal(str: string): string {
    return str
      .split(/[_-]/)
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('')
  }

  /**
   * Check if a field name looks like a foreign key.
   */
  private static isForeignKeyName(nameLower: string): boolean {
    // Must not be just "id"
    if (nameLower === 'id' || nameLower === '_id') return false

    // Explicit FK suffixes
    if (nameLower.endsWith('_id') || nameLower.endsWith('_uuid')) return true

    // camelCase patterns: userId, categoryId (but not "id" alone or "valid", "rapid", etc.)
    if (/[a-z]Id$/.test(nameLower) && nameLower.length > 3) return true

    return false
  }

  /**
   * Check if a string looks like a UUID.
   */
  private static isUuidLike(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  }

  /**
   * Check if a string looks like an ISO date/datetime.
   */
  private static isIsoDateTimeLike(value: string): boolean {
    return /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(value)
  }

  // ── Public: Generate Buildlish model source code ─────────────────

  /**
   * Generate a TypeScript model class definition from an InferredModel.
   * Useful for exporting inferred schemas into code files.
   */
  static generateModelCode(model: InferredModel): string {
    const lines: string[] = []

    lines.push(`import { BaseModel, Model } from '@buildlish/core'`)
    lines.push('')
    lines.push(`@Model({`)
    lines.push(`  tableName: '${model.tableName}',`)
    lines.push(`  timestamps: true,`)
    lines.push(`  softDelete: false,`)
    lines.push(`  audit: false,`)
    lines.push(`  multiTenant: false,`)
    lines.push(`  acl: true,`)
    lines.push(`})`)
    lines.push(`export class ${model.name} extends BaseModel {`)
    lines.push(`  static schema = {`)
    lines.push(`    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },`)

    for (const field of model.fields) {
      if (field.name === 'id' || field.name === '_id') continue

      const parts: string[] = []
      parts.push(`type: '${this.fieldTypeToSchemaType(field.type)}'`)

      if (field.required) parts.push(`required: true`)
      if (field.enum && field.enum.length > 0) {
        parts.push(`enum: [${field.enum.map(v => `'${v}'`).join(', ')}]`)
      }
      if (field.reference && field.reference !== 'self') {
        parts.push(`reference: { table: '${field.reference}', field: 'id', onDelete: 'SET NULL' }`)
      }

      const schemaType = this.fieldTypeToSchemaType(field.type)
      if (schemaType === 'string' && !field.enum) {
        parts.push(`length: 255`)
      }

      lines.push(`    ${field.name}: { ${parts.join(', ')} },`)
    }

    lines.push(`    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },`)
    lines.push(`    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },`)
    lines.push(`    createdBy: { type: 'uuid' },`)
    lines.push(`    updatedBy: { type: 'uuid' },`)
    lines.push(`  }`)
    lines.push(`}`)

    return lines.join('\n')
  }

  /**
   * Map inferred field type back to Buildlish schema type for model definitions.
   */
  private static fieldTypeToSchemaType(inferredType: string): string {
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
    }
    return map[inferredType] || inferredType
  }
}
