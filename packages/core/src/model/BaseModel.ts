import { z } from 'zod'
import { tenantDb as db } from '../database/tenantDb'
import { config as appConfig } from '../config'
import { TenantContext } from '../database/tenant'
import { AuditLog } from '../database/audit'
import { eventBus } from '../events'
import { cache } from '../cache'
import { logger } from '../logger'
import { AccessControl } from '../security/AccessControl'
import { RecordRuleEngine } from '../security/RecordRuleEngine'
import { FieldSecurity } from '../security/FieldSecurity'
import { ApiValidationError, AccessDeniedError } from '../security/errors'
import { WorkflowEngine } from '../workflow/WorkflowEngine'
import type { WorkflowDefinition, WorkflowTransition } from '../workflow/WorkflowEngine'
import { DDLManager } from './base/DDLManager'
import { HookRunner } from './base/HookRunner'
import { FieldResolver } from './base/FieldResolver'
import { RowTransformer } from './base/RowTransformer'
import { assertNoReservedColumnNames } from './base/ReservedWords'
import type { FieldDefinition, ModelMixin, ModelOptions, QueryOptions } from './base/types'
import { DomainEngine } from '../domain/DomainEngine'
import { ModelRegistry } from './registry'
import { ServiceRegistry } from '../service/ServiceRegistry'
import { RemoteService } from '../service/RemoteService'

// Re-export types for backward compatibility
export type { FieldType, FieldDefinition, ModelSchema, ModelMixin, ModelOptions, QueryOptions } from './base/types'

export abstract class BaseModel<_T = unknown> {
  protected static tableName: string
  static schema: any = {}
  static options: ModelOptions = {}
  protected static validationSchema: z.ZodSchema

  /**
   * Map camelCase schema field names to actual DB column names.
   * Timestamp fields are always stored as snake_case by DDL (created_at, updated_at, etc.)
   * even though schemas define them as createdAt, updatedAt, etc.
   */
  private static readonly TIMESTAMP_COLUMN_MAP: Record<string, string> = {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    createdBy: 'created_by',
    updatedBy: 'updated_by',
    deletedAt: 'deleted_at',
  }

  static toColumnName(field: string): string {
    // Timestamps have explicit snake_case mapping
    if (this.TIMESTAMP_COLUMN_MAP[field]) return this.TIMESTAMP_COLUMN_MAP[field]
    // PostgreSQL lowercases unquoted column names created from camelCase schema keys.
    // e.g., schema key "nativeName" → DB column "nativename"
    // But keys already in snake_case (e.g., "is_active") stay as-is.
    return field.toLowerCase()
  }

  // Workflow definition — override in subclasses to enable state machine validation
  static workflow?: WorkflowDefinition

  // Server actions are now DB-driven via the Action model.
  // Business logic methods stay as static methods (e.g., static async actionConfirm(ids, params))
  // and are referenced by name from Action records.

  // @deprecated — use Action model seeding instead of static actions
  static actions: Record<string, {
    label: string
    method: string
    confirm?: string
    multi?: boolean
    states?: string[]
    groups?: string[]
  }> = {}

  // Onchange handlers — maps watched field names to static method names
  static onchange: Record<string, string> = {}

  // View defaults — model-level configuration inherited by views.
  // Views can override any of these. viewEnricher merges model defaults under view-level settings.
  static viewDefaults?: {
    list?: { limit?: number; orderBy?: string[]; search?: boolean; create?: boolean; edit?: boolean; delete?: boolean }
    form?: { edit?: boolean; print?: boolean; delete?: boolean; duplicate?: boolean }
  }

  private static models = new Map<string, typeof BaseModel>()
  private static tableCreationQueue: Array<{ model: typeof BaseModel; dependencies: string[] }> = []
  private static debug = process.env.NODE_ENV === 'development' || process.env.BUILDLISH_DEBUG === 'true'

  static getModelDependencies(modelClass: typeof BaseModel): string[] {
    const dependencies: string[] = []
    const schema = modelClass.schema
    const ownTable = modelClass.getTableName()

    for (const [_field, definition] of Object.entries(schema) as [string, FieldDefinition][]) {
      if (definition.reference && definition.reference.table !== ownTable) {
        dependencies.push(definition.reference.table)
      }
    }

    return [...new Set(dependencies)]
  }

  static register(modelClass: typeof BaseModel) {
    const tableName = modelClass.getTableName()

    // Compose mixin schemas and hooks
    const mixins = modelClass.options?.mixins
    if (mixins && mixins.length > 0) {
      const ownSchema = modelClass.schema || {}
      const merged: Record<string, any> = {}
      const mixinHooks: ModelMixin['hooks'][] = []

      for (const mixin of mixins) {
        Object.assign(merged, mixin.schema)
        if (mixin.hooks) {
          mixinHooks.push(mixin.hooks)
        }
      }

      // Own schema fields win over mixin fields
      Object.assign(merged, ownSchema)
      modelClass.schema = merged
      ;(modelClass as any)._mixinHooks = mixinHooks
    }

    // Fail fast on PostgreSQL reserved-word column names — the DDL builder
    // emits unquoted identifiers, so reserved words break CREATE TABLE.
    assertNoReservedColumnNames(tableName, modelClass.schema || {})

    this.models.set(tableName, modelClass)

    // Apply any pending extensions from modules that loaded earlier
    ModelRegistry.applyPendingExtensions(tableName)

    // Add to creation queue with dependencies
    const dependencies = this.getModelDependencies(modelClass)
    this.tableCreationQueue.push({ model: modelClass, dependencies })

    if (this.debug) {
      logger.info(`📝 Model registered: ${tableName} with dependencies: [${dependencies.join(', ')}]`)
    }
  }

  static async createAllTables() {
    await DDLManager.createAllTables(this.tableCreationQueue)
  }

  static getTableName(): string {
    return this.options?.tableName || this.name.toLowerCase()
  }

  /**
   * If this model is registered as belonging to a remote microservice in
   * ServiceRegistry, returns the service code. Otherwise undefined and
   * callers proceed with the normal local DB pipeline.
   *
   * Used by all CRUD methods (create/findById/findAll/update/delete/
   * count/findOne) to transparently proxy reads & writes to the owning
   * service. The remote service runs the full ACL / hook / validation
   * pipeline so we don't duplicate any of that here.
   */
  static getRemoteServiceCode(): string | undefined {
    return ServiceRegistry.getServiceForModel(this.getTableName())
  }

  /** Build the standard REST endpoint for this model on its remote service */
  protected static _remotePath(suffix = ''): string {
    return `/api/v1/${this.getTableName()}${suffix}`
  }

  static async createTable(modelClass: typeof BaseModel) {
    await DDLManager.createTableWithoutConstraints(modelClass)
    await DDLManager.addForeignKeyConstraints(modelClass)
  }

  // Lifecycle hooks — override in subclasses for business logic
  protected static async beforeCreate<T>(data: Partial<T>): Promise<Partial<T>> { return data }
  protected static async afterCreate<T>(_record: T, _data: Partial<T>): Promise<void> {}
  protected static async beforeUpdate<T>(_id: string, data: Partial<T>, _existing: T): Promise<Partial<T>> { return data }
  protected static async afterUpdate<T>(_record: T, _oldRecord: T, _data: Partial<T>): Promise<void> {}
  protected static async beforeDelete(_id: string, _existing: any): Promise<void> {}
  protected static async afterDelete(_id: string, _existing: any): Promise<void> {}

  // Row transformation delegates (kept for backward compat — code calling MyModel.transformRow())
  static transformRow<T>(row: any): T {
    return RowTransformer.transformRow<T>(this, row)
  }

  static transformRows<T>(rows: any[]): T[] {
    return RowTransformer.transformRows<T>(this, rows)
  }

  // CRUD Operations

  static async create<T>(data: Partial<T>): Promise<T> {
    // Remote routing — proxy to owning service when this model lives elsewhere
    const remote = this.getRemoteServiceCode()
    if (remote) {
      return RemoteService.post<T>(remote, this._remotePath(), data)
    }

    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'create')
    }

    // Field security: strip unauthorized write fields
    data = await FieldSecurity.filterWriteFields(data as any, this.schema) as Partial<T>

    // Lifecycle hook: beforeCreate (mixin hooks + model hook)
    data = await HookRunner.runBeforeCreate<T>(this, data)

    // Resolve stored computed fields
    data = await FieldResolver.resolveStoredComputed(this, data as any, null) as Partial<T>

    // Resolve onchange handlers
    data = await FieldResolver.resolveOnchangeForCreate(this, data as any) as Partial<T>

    const tableName = this.getTableName()
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    // Validate data
    if (this.validationSchema) {
      data = this.validationSchema.parse(data)
    }

    const record: any = {
      id: crypto.randomUUID(),
      ...data
    }

    // Remove virtual fields before INSERT
    const schema_ = (this as any).schema || {}
    for (const [fieldName, def] of Object.entries(schema_) as [string, FieldDefinition][]) {
      if (def.virtual && fieldName in record) {
        delete record[fieldName]
      }
    }

    const strategy = appConfig.get('TENANT_STRATEGY')
    if (strategy === 'row' && this.options.multiTenant !== false) {
      record.tenant_id = tenantId
    }

    if (this.options.timestamps !== false) {
      record.created_at = new Date()
      record.updated_at = new Date()
      record.created_by = userId
      record.updated_by = userId
    }

    // Serialize JSONB values — the pg driver converts JS arrays to PG array literals,
    // which fails for JSONB columns. Stringify objects/arrays for JSONB fields.
    const schema = (this as any).schema || {}
    const locale = TenantContext.getLocale()

    for (const key of Object.keys(record)) {
      const val = record[key]
      const def = schema[key] || schema[key.toLowerCase()]

      // Handle translatable fields: wrap plain strings as { locale: value }
      if (def?.translate && val !== null && val !== undefined) {
        if (typeof val === 'string') {
          record[key] = JSON.stringify({ [locale]: val })
        } else if (typeof val === 'object' && !(val instanceof Date)) {
          record[key] = JSON.stringify(val)
        }
        continue
      }

      // Relation pickers (many2one widgets, select-with-search components)
      // commonly return `{ id, name }` objects. The DB column is a UUID, so
      // PostgreSQL rejects the JSON. Unwrap to the id when the column is
      // UUID-typed (with or without `reference` — covers self-FK and
      // ad-hoc UUID columns alike).
      if (
        val !== null && val !== undefined &&
        typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)
      ) {
        if (def?.type === 'uuid' && typeof (val as any).id === 'string') {
          record[key] = (val as any).id
          continue
        }
      }

      if (val !== null && val !== undefined && typeof val === 'object' && !(val instanceof Date)) {
        // Check schema for this field (try exact key and lowercased)
        if (def && (def.type === 'jsonb' || def.type === 'json')) {
          record[key] = JSON.stringify(val)
        }
      }
    }

    // Build INSERT query — collapse keys that map to the same DB column
    // (e.g. `deletedAt` + `deleted_at` both → `deleted_at`). This happens when
    // a payload mixes camelCase (from a previous read) with snake_case
    // (e.g. a duplicate-record handler explicitly clearing `deleted_at: null`).
    // Last write wins, mirroring plain object-spread semantics.
    const columnToValue = new Map<string, any>()
    for (const field of Object.keys(record)) {
      columnToValue.set(this.toColumnName(field), record[field])
    }
    const columns = [...columnToValue.keys()]
    const values = [...columnToValue.values()]
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ')

    const sql = `
      INSERT INTO ${tableName} (${columns.join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `

    const rawResult = await db.getOne(sql, values)
    const result = this.transformRow<any>(rawResult)

    // Emit event
    await eventBus.publish(`${tableName}:created`, result, { tenantId, userId })

    // Audit log
    if (this.options.audit !== false) {
      await AuditLog.log({
        entityType: tableName,
        entityId: result.id,
        action: 'CREATE',
        newValue: result,
        tenantId,
        userId
      })
    }

    // Cache
    if (this.options.cache !== false) {
      await cache.set(`${tableName}:${result.id}`, result, 3600)
    }

    // Versioning — opt-in per model via `versioned: true`. Records a
    // ResourceVersion row with `action: 'created'` and the full snapshot
    // so future rollback can return to this state. Lazy-imported so
    // BaseModel doesn't pull the entire version subsystem at load time.
    if (this.options.versioned === true && result?.id) {
      try {
        const { VersionService } = await import('../version/VersionService.js')
        await VersionService.record({
          resourceType: `record:${tableName}`,
          resourceId: String(result.id),
          action: 'created',
          snapshot: result,
          actorUserId: userId || undefined,
          summary: 'Created',
          metadata: { tenantId: tenantId || undefined },
        })
      } catch {
        // Versioning failure must NEVER break the underlying write.
      }
    }

    // Lifecycle hook: afterCreate (mixin hooks + model hook)
    await HookRunner.runAfterCreate<T>(this, result as T, data)

    return result as T
  }

  static async findById<T>(id: string, options: QueryOptions = {}): Promise<T | null> {
    // Remote routing — proxy to owning service when this model lives elsewhere
    const remote = this.getRemoteServiceCode()
    if (remote) {
      try {
        return await RemoteService.json<T | null>(remote, 'GET', this._remotePath(`/${id}`))
      } catch (err: any) {
        if (err?.status === 404) return null
        throw err
      }
    }

    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'read')
    }

    const tableName = this.getTableName()

    // Check cache first
    if (this.options.cache !== false && !options.transaction) {
      const cached = await cache.get<T>(`${tableName}:${id}`)
      if (cached) return cached
    }

    let sql = `SELECT * FROM ${tableName} WHERE id = $1`
    const params: any[] = [id]

    const strategy = appConfig.getTenantStrategy()
    if (strategy === 'row' && this.options.multiTenant !== false) {
      sql += ` AND tenant_id = $2`
      params.push(TenantContext.getTenantId())
    }

    if (this.options.softDelete !== false || this.options.paranoid) {
      sql += ` AND deleted_at IS NULL`
    }

    // Record rules: inject row-level security
    if (this.options.acl !== false) {
      const rr = await RecordRuleEngine.evaluate(tableName, 'read', params.length)
      if (rr.whereClauses.length > 0) {
        sql += ` AND ${rr.whereClauses.join(' AND ')}`
        params.push(...rr.params)
      }
    }

    const rawResult = await db.getOne<T>(sql, params)
    let result = rawResult ? this.transformRow<T>(rawResult) : null

    // Field security: strip unauthorized read fields
    if (result && this.options.acl !== false) {
      result = await FieldSecurity.filterReadFields(result as any, this.schema) as T
    }

    // Cache result
    if (result && this.options.cache !== false) {
      await cache.set(`${tableName}:${id}`, result, 3600)
    }

    return result
  }

  static async findAll<T>(options: QueryOptions = {}): Promise<T[]> {
    // Remote routing — proxy to owning service when this model lives elsewhere
    const remote = this.getRemoteServiceCode()
    if (remote) {
      // POST /search handles the full QueryOptions payload (where, domain,
      // orderBy, limit, offset, select, etc.) without query-string limits.
      const res = await RemoteService.json<T[] | { data: T[] } | { rows: T[] }>(
        remote,
        'POST',
        this._remotePath('/search'),
        options,
      )
      if (Array.isArray(res)) return res
      if (res && typeof res === 'object') {
        if (Array.isArray((res as any).data)) return (res as any).data
        if (Array.isArray((res as any).rows)) return (res as any).rows
      }
      return []
    }

    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'list')
    }

    const tableName = this.getTableName()
    const params: any[] = []
    let paramCount = 0

    // Build SELECT clause
    let sql = 'SELECT '
    if (options.distinct) {
      sql += 'DISTINCT '
      if (Array.isArray(options.distinct)) {
        sql += `ON (${options.distinct.join(', ')}) `
      }
    }

    if (options.select) {
      if (Array.isArray(options.select)) {
        sql += options.select.join(', ')
      } else {
        const fields = Object.entries(options.select)
          .filter(([_, include]) => include)
          .map(([field, _]) => field)
        sql += fields.length > 0 ? fields.join(', ') : '*'
      }
    } else {
      sql += '*'
    }

    sql += ` FROM "${tableName}"`
    const joinClauses: string[] = []

    // Build WHERE clause
    const whereClauses: string[] = []

    const strategy = appConfig.get('TENANT_STRATEGY')
    if (strategy === 'row' && this.options.multiTenant !== false) {
      paramCount++
      whereClauses.push(`tenant_id = $${paramCount}`)
      params.push(TenantContext.getTenantId())
    }

    if (this.options.softDelete !== false || this.options.paranoid) {
      whereClauses.push('deleted_at IS NULL')
    }

    if (options.where) {
      for (const [field, value] of Object.entries(options.where)) {
        const col = this.toColumnName(field)
        paramCount++
        if (value === null) {
          whereClauses.push(`${col} IS NULL`)
        } else if (Array.isArray(value)) {
          const placeholders = value.map((_, i) => `$${paramCount + i}`).join(', ')
          whereClauses.push(`${col} IN (${placeholders})`)
          params.push(...value)
          paramCount += value.length - 1
        } else {
          whereClauses.push(`${col} = $${paramCount}`)
          params.push(value)
        }
      }
    }

    // Domain expression: full operator support, boolean logic, JOINs
    if (options.domain) {
      const domainResult = DomainEngine.toSQL(
        options.domain,
        tableName,
        this.buildDomainContext(),
        paramCount,
        (t: string) => ModelRegistry.get(t) as any
      )
      if (domainResult.where && domainResult.where !== '1=1') {
        whereClauses.push(`(${domainResult.where})`)
        params.push(...domainResult.params)
        paramCount = domainResult.paramOffset
      }
      if (domainResult.joins.length > 0) {
        joinClauses.push(...domainResult.joins)
      }
    }

    // Record rules: inject row-level security WHERE clauses
    if (this.options.acl !== false) {
      const rr = await RecordRuleEngine.evaluate(tableName, 'read', paramCount)
      if (rr.whereClauses.length > 0) {
        whereClauses.push(...rr.whereClauses)
        params.push(...rr.params)
        paramCount = rr.paramOffset
      }
    }

    // Cursor pagination
    if (options.cursor) {
      const cursorField = options.cursor.field || 'id'
      if (options.cursor.after) {
        paramCount++
        whereClauses.push(`${cursorField} > $${paramCount}`)
        params.push(options.cursor.after)
      }
      if (options.cursor.before) {
        paramCount++
        whereClauses.push(`${cursorField} < $${paramCount}`)
        params.push(options.cursor.before)
      }
    }

    // Inject JOINs (from domain dot-notation)
    if (joinClauses.length > 0) {
      sql += ' ' + joinClauses.join(' ')
    }

    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(' AND ')}`
    }

    // Add GROUP BY
    if (options.groupBy) {
      sql += ` GROUP BY ${options.groupBy.join(', ')}`
    }

    // Add HAVING
    if (options.having) {
      const havingClauses: string[] = []
      for (const [field, value] of Object.entries(options.having)) {
        const col = this.toColumnName(field)
        paramCount++
        havingClauses.push(`${col} = $${paramCount}`)
        params.push(value)
      }
      sql += ` HAVING ${havingClauses.join(' AND ')}`
    }

    // Add ORDER BY
    if (options.orderBy) {
      if (Array.isArray(options.orderBy)) {
        const clauses = options.orderBy.map((item: any) => {
          if (typeof item === 'string') {
            // Support '-field' shorthand for DESC ordering (e.g. '-created_at')
            if (item.startsWith('-')) return `${this.toColumnName(item.slice(1))} DESC`
            return this.toColumnName(item)
          }
          if (item && typeof item === 'object' && item.field) {
            const rawField = item.field.startsWith('-') ? item.field.slice(1) : item.field
            const f = this.toColumnName(rawField)
            const dir = item.field.startsWith('-') ? 'DESC' : (item.direction || 'ASC')
            return `${f} ${dir.toUpperCase()}`
          }
          return String(item)
        })
        sql += ` ORDER BY ${clauses.join(', ')}`
      } else {
        const orderClauses = Object.entries(options.orderBy)
          .map(([field, direction]) => {
            const rawField = field.startsWith('-') ? field.slice(1) : field
            const f = this.toColumnName(rawField)
            const dir = field.startsWith('-') ? 'DESC' : (direction as string)
            return `${f} ${dir.toUpperCase()}`
          })
        sql += ` ORDER BY ${orderClauses.join(', ')}`
      }
    }

    // Add LIMIT and OFFSET
    if (options.limit) {
      paramCount++
      sql += ` LIMIT $${paramCount}`
      params.push(options.limit)
    }

    if (options.offset) {
      paramCount++
      sql += ` OFFSET $${paramCount}`
      params.push(options.offset)
    }

    // Add locking
    if (options.lock) {
      if (options.lock === 'update') {
        sql += ' FOR UPDATE'
      } else if (options.lock === 'share') {
        sql += ' FOR SHARE'
      }
    }

    const rawResults = await db.getMany<T>(sql, params)
    const results = this.transformRows<T>(rawResults)

    // Field security: strip unauthorized read fields
    if (this.options.acl !== false && results.length > 0) {
      for (let i = 0; i < results.length; i++) {
        results[i] = await FieldSecurity.filterReadFields(results[i] as any, this.schema) as T
      }
    }

    // Handle includes (relations)
    if (options.include) {
      for (const [_relation, _includeOptions] of Object.entries(options.include)) {
        // Load related data
        // This would need to be implemented based on relation definitions
      }
    }

    return results
  }

  static async update<T>(id: string, data: Partial<T>): Promise<T | null> {
    // Remote routing — proxy to owning service when this model lives elsewhere
    const remote = this.getRemoteServiceCode()
    if (remote) {
      try {
        return await RemoteService.json<T | null>(remote, 'PUT', this._remotePath(`/${id}`), data)
      } catch (err: any) {
        if (err?.status === 404) return null
        throw err
      }
    }

    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'update')
    }

    // Field security: strip unauthorized write fields
    data = await FieldSecurity.filterWriteFields(data as any, this.schema) as Partial<T>

    const tableName = this.getTableName()
    const strategy = appConfig.getTenantStrategy()
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    // Get old value for audit
    const oldValue = await this.findById(id)
    if (!oldValue) return null

    // Lifecycle hook: beforeUpdate (mixin hooks + model hook)
    data = await HookRunner.runBeforeUpdate<T>(this, id, data, oldValue as T)

    // Workflow validation: validate state transitions if model defines a workflow
    let pendingTransition: WorkflowTransition | null = null
    if (this.workflow) {
      const stateField = this.workflow.field
      const newState = (data as any)[stateField]
      if (newState !== undefined) {
        const currentState = (oldValue as any)[stateField]
        if (currentState !== newState) {
          pendingTransition = await WorkflowEngine.validate(this, this.workflow, currentState, newState, oldValue)
        }
      }
    }

    // Resolve stored computed fields
    data = await FieldResolver.resolveStoredComputed(this, data as any, oldValue) as Partial<T>

    // Resolve onchange handlers
    data = await FieldResolver.resolveOnchange(this, data as any, oldValue) as Partial<T>

    // Validate data
    if (this.validationSchema) {
      data = (this.validationSchema as any).partial().parse(data)
    }

    const updateData: any = { ...data }

    // Remove virtual fields before UPDATE
    const schema_ = (this as any).schema || {}
    for (const [fieldName, def] of Object.entries(schema_) as [string, FieldDefinition][]) {
      if (def.virtual && fieldName in updateData) {
        delete updateData[fieldName]
      }
    }

    if (this.options.timestamps !== false) {
      updateData.updated_at = new Date()
      updateData.updated_by = userId
    }

    // Serialize JSONB values (same as create)
    const schema = (this as any).schema || {}
    const locale = TenantContext.getLocale()
    const translateMergeFields: string[] = [] // fields that need jsonb_set merge

    for (const key of Object.keys(updateData)) {
      const val = updateData[key]
      const def = schema[key] || schema[key.toLowerCase()]

      // Handle translatable fields
      if (def?.translate && val !== null && val !== undefined) {
        if (typeof val === 'string') {
          // Merge only the current locale into the existing JSONB via jsonb_set
          translateMergeFields.push(key)
          // Value stays as plain string — will be used in jsonb_set SQL below
        } else if (typeof val === 'object' && !(val instanceof Date)) {
          // Full translations object from TranslationEditor — replace entirely
          updateData[key] = JSON.stringify(val)
        }
        continue
      }

      // Unwrap relation-picker objects (`{ id, name }`) on UUID columns —
      // see matching logic in create() above.
      if (
        val !== null && val !== undefined &&
        typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)
      ) {
        if (def?.type === 'uuid' && typeof (val as any).id === 'string') {
          updateData[key] = (val as any).id
          continue
        }
      }

      if (val !== null && val !== undefined && typeof val === 'object' && !(val instanceof Date)) {
        if (def && (def.type === 'jsonb' || def.type === 'json')) {
          updateData[key] = JSON.stringify(val)
        }
      }
    }

    // Build UPDATE query — collapse keys that map to the same DB column
    // (e.g. `deletedAt` + `deleted_at`). Last write wins, mirroring plain
    // object-spread semantics. See the matching dedupe in create() above.
    const dedupedByColumn = new Map<string, { field: string; value: any }>()
    for (const field of Object.keys(updateData)) {
      dedupedByColumn.set(this.toColumnName(field), { field, value: updateData[field] })
    }
    const fields = [...dedupedByColumn.values()].map(e => e.field)
    const values = [...dedupedByColumn.values()].map(e => e.value)
    let paramCount = 2

    if (strategy === 'row' && this.options.multiTenant !== false) {
      paramCount = 3
    }

    const setClauses = fields.map((field, i) => {
      const col = this.toColumnName(field)
      if (translateMergeFields.includes(field)) {
        // Merge only the current locale into existing JSONB:
        // jsonb_set(COALESCE(field, '{}'), '{en_US}', to_jsonb($N::text))
        return `${col} = jsonb_set(COALESCE(${col}, '{}'::jsonb), '{${locale}}', to_jsonb($${paramCount + i}::text))`
      }
      return `${col} = $${paramCount + i}`
    }).join(', ')

    let sql = `UPDATE ${tableName} SET ${setClauses} WHERE id = $1`
    const params = [id]

    if (strategy === 'row' && this.options.multiTenant !== false) {
      sql += ` AND tenant_id = $2`
      params.push(tenantId)
    }

    params.push(...(values as any[]))
    sql += ' RETURNING *'

    const rawUpdated = await db.getOne<T>(sql, params)
    const updated = rawUpdated ? this.transformRow<T>(rawUpdated) : null

    if (updated) {
      // Emit event
      await eventBus.publish(`${tableName}:updated`, {
        old: oldValue,
        new: updated
      }, { tenantId, userId })

      // Audit log
      if (this.options.audit !== false) {
        await AuditLog.log({
          entityType: tableName,
          entityId: id,
          action: 'UPDATE',
          oldValue,
          newValue: updated,
          tenantId,
          userId
        })
      }

      // Update cache
      if (this.options.cache !== false) {
        await cache.delete(`${tableName}:${id}`)
        await cache.set(`${tableName}:${id}`, updated, 3600)
      }

      // Versioning — record `updated` event with the post-write snapshot.
      // We don't store the prior snapshot here because the previous
      // version's row already carries it (this is the standard
      // event-sourcing layout: each row is a point-in-time state).
      if (this.options.versioned === true) {
        try {
          const { VersionService } = await import('../version/VersionService.js')
          await VersionService.record({
            resourceType: `record:${tableName}`,
            resourceId: String(id),
            action: 'updated',
            snapshot: updated as any,
            actorUserId: userId || undefined,
            summary: 'Updated',
            metadata: { tenantId: tenantId || undefined },
          })
        } catch {}
      }

      // Lifecycle hook: afterUpdate (mixin hooks + model hook)
      await HookRunner.runAfterUpdate<T>(this, updated, oldValue as T, data)

      // Workflow: execute post-transition logic
      if (pendingTransition && this.workflow) {
        await WorkflowEngine.executePostTransition(this, this.workflow, pendingTransition, updated)
      }
    }

    return updated
  }

  static async delete(id: string, force = false): Promise<boolean> {
    // Remote routing — proxy to owning service when this model lives elsewhere
    const remote = this.getRemoteServiceCode()
    if (remote) {
      const suffix = force ? `/${id}?force=true` : `/${id}`
      try {
        await RemoteService.json(remote, 'DELETE', this._remotePath(suffix))
        return true
      } catch (err: any) {
        if (err?.status === 404) return false
        throw err
      }
    }

    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'delete')
    }

    const tableName = this.getTableName()
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    const record = await this.findById(id)
    if (!record) return false

    // Lifecycle hook: beforeDelete (mixin hooks + model hook)
    await HookRunner.runBeforeDelete(this, id, record)

    let sql: string
    const params: any[] = [id]

    if (!force && (this.options.softDelete !== false || this.options.paranoid)) {
      // Soft delete
      sql = `UPDATE ${tableName} SET deleted_at = CURRENT_TIMESTAMP`

      if (this.options.timestamps !== false) {
        sql += ', updated_by = $2'
        params.push(userId)
      }

      sql += ` WHERE id = $1`

      const strategy = appConfig.get('TENANT_STRATEGY')
      if (strategy === 'row' && this.options.multiTenant !== false) {
        sql += ` AND tenant_id = $${params.length + 1}`
        params.push(tenantId)
      }
    } else {
      // Hard delete
      sql = `DELETE FROM ${tableName} WHERE id = $1`

      const strategy = appConfig.get('TENANT_STRATEGY')
      if (strategy === 'row' && this.options.multiTenant !== false) {
        sql += ` AND tenant_id = $2`
        params.push(tenantId)
      }
    }

    const affected = await db.execute(sql, params)

    if (affected > 0) {
      // Emit event
      await eventBus.publish(`${tableName}:deleted`, { id }, { tenantId, userId })

      // Audit log
      if (this.options.audit !== false) {
        await AuditLog.log({
          entityType: tableName,
          entityId: id,
          action: 'DELETE',
          oldValue: record,
          tenantId,
          userId
        })
      }

      // Remove from cache
      if (this.options.cache !== false) {
        await cache.delete(`${tableName}:${id}`)
      }

      // Versioning — record the deletion. Snapshot is `null`; the prior
      // version's row carries the last state, and `metadata.priorSnapshot`
      // mirrors it inline so a restore can rebuild without re-querying
      // the version log.
      if (this.options.versioned === true) {
        try {
          const { VersionService } = await import('../version/VersionService.js')
          await VersionService.record({
            resourceType: `record:${tableName}`,
            resourceId: String(id),
            action: 'deleted',
            snapshot: null,
            actorUserId: userId || undefined,
            summary: force ? 'Hard-deleted' : 'Deleted',
            metadata: { tenantId: tenantId || undefined, priorSnapshot: record, force },
          })
        } catch {}
      }

      // Lifecycle hook: afterDelete (mixin hooks + model hook)
      await HookRunner.runAfterDelete(this, id, record)

      return true
    }

    return false
  }

  // Additional query methods

  static async count(where?: Record<string, any>, domain?: import('../domain/types').Domain): Promise<number> {
    // Remote routing — proxy to owning service when this model lives elsewhere
    const remote = this.getRemoteServiceCode()
    if (remote) {
      const res = await RemoteService.json<{ count: number } | number>(
        remote,
        'POST',
        this._remotePath('/count'),
        { where, domain },
      )
      return typeof res === 'number' ? res : (res?.count ?? 0)
    }

    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'read')
    }

    const tableName = this.getTableName()
    const params: any[] = []
    let paramCount = 0

    let sql = `SELECT COUNT(*) as count FROM "${tableName}"`
    const joinClauses: string[] = []
    const whereClauses: string[] = []

    const strategy = appConfig.get('TENANT_STRATEGY')
    if (strategy === 'row' && this.options.multiTenant !== false) {
      paramCount++
      whereClauses.push(`tenant_id = $${paramCount}`)
      params.push(TenantContext.getTenantId())
    }

    if (this.options.softDelete !== false || this.options.paranoid) {
      whereClauses.push('deleted_at IS NULL')
    }

    if (where) {
      for (const [field, value] of Object.entries(where)) {
        const col = this.toColumnName(field)
        paramCount++
        whereClauses.push(`${col} = $${paramCount}`)
        params.push(value)
      }
    }

    // Domain expression support
    if (domain) {
      const domainResult = DomainEngine.toSQL(
        domain,
        tableName,
        this.buildDomainContext(),
        paramCount,
        (t: string) => ModelRegistry.get(t) as any
      )
      if (domainResult.where && domainResult.where !== '1=1') {
        whereClauses.push(`(${domainResult.where})`)
        params.push(...domainResult.params)
        paramCount = domainResult.paramOffset
      }
      if (domainResult.joins.length > 0) {
        joinClauses.push(...domainResult.joins)
      }
    }

    // Record rules
    if (this.options.acl !== false) {
      const rr = await RecordRuleEngine.evaluate(tableName, 'read', paramCount)
      if (rr.whereClauses.length > 0) {
        whereClauses.push(...rr.whereClauses)
        params.push(...rr.params)
      }
    }

    if (joinClauses.length > 0) {
      sql += ' ' + joinClauses.join(' ')
    }

    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(' AND ')}`
    }

    const result = await db.getOne<{ count: string }>(sql, params)
    return parseInt(result?.count || '0')
  }

  /**
   * Aggregate data with GROUP BY and measure functions (count, sum, avg, min, max).
   * Respects ACL, multi-tenancy, soft delete, domain expressions, and record rules.
   */
  static async aggregate(options: {
    groupBy?: string[]
    measures: Array<{ field: string; fn: 'count' | 'sum' | 'avg' | 'min' | 'max'; alias?: string }>
    domain?: import('../domain/types').Domain
    where?: Record<string, any>
    limit?: number
    orderBy?: string
  }): Promise<{ rows: any[]; total?: Record<string, any> }> {
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'read')
    }

    const tableName = this.getTableName()
    const schema = (this as any).schema || {}
    const VALID_FNS = new Set(['count', 'sum', 'avg', 'min', 'max'])

    // Validate measures
    for (const m of options.measures) {
      if (!VALID_FNS.has(m.fn)) throw new ApiValidationError(`Invalid aggregate function: ${m.fn}`)
      if (m.fn !== 'count' && !schema[m.field]) {
        throw new ApiValidationError(`Unknown field: ${m.field}`)
      }
    }

    // Validate groupBy fields
    if (options.groupBy) {
      for (const g of options.groupBy) {
        if (!schema[g]) throw new ApiValidationError(`Unknown groupBy field: ${g}`)
      }
    }

    // Build SELECT clause
    const selectParts: string[] = []
    if (options.groupBy && options.groupBy.length > 0) {
      for (const g of options.groupBy) {
        selectParts.push(`"${tableName}".${g}`)
      }
    }
    for (const m of options.measures) {
      const alias = m.alias || `${m.fn}_${m.field}`
      if (m.fn === 'count') {
        selectParts.push(`COUNT("${tableName}".${m.field}) AS "${alias}"`)
      } else {
        selectParts.push(`${m.fn.toUpperCase()}("${tableName}".${m.field}) AS "${alias}"`)
      }
    }

    const params: any[] = []
    let paramCount = 0
    const joinClauses: string[] = []
    const whereClauses: string[] = []

    // Multi-tenancy
    const strategy = appConfig.getTenantStrategy()
    if (strategy === 'row' && this.options.multiTenant !== false) {
      paramCount++
      whereClauses.push(`"${tableName}".tenant_id = $${paramCount}`)
      params.push(TenantContext.getTenantId())
    }

    // Soft delete
    if (this.options.softDelete !== false || (this as any).options?.paranoid) {
      whereClauses.push(`"${tableName}".deleted_at IS NULL`)
    }

    // Simple where
    if (options.where) {
      for (const [field, value] of Object.entries(options.where)) {
        const col = this.toColumnName(field)
        paramCount++
        whereClauses.push(`"${tableName}".${col} = $${paramCount}`)
        params.push(value)
      }
    }

    // Domain expression
    if (options.domain) {
      const domainResult = DomainEngine.toSQL(
        options.domain, tableName, this.buildDomainContext(), paramCount,
        (t: string) => ModelRegistry.get(t) as any
      )
      if (domainResult.where && domainResult.where !== '1=1') {
        whereClauses.push(`(${domainResult.where})`)
        params.push(...domainResult.params)
        paramCount = domainResult.paramOffset
      }
      if (domainResult.joins.length > 0) {
        joinClauses.push(...domainResult.joins)
      }
    }

    // Record rules
    if (this.options.acl !== false) {
      const rr = await RecordRuleEngine.evaluate(tableName, 'read', paramCount)
      if (rr.whereClauses.length > 0) {
        whereClauses.push(...rr.whereClauses)
        params.push(...rr.params)
      }
    }

    // Assemble SQL
    let sql = `SELECT ${selectParts.join(', ')} FROM "${tableName}"`
    if (joinClauses.length > 0) sql += ' ' + joinClauses.join(' ')
    if (whereClauses.length > 0) sql += ` WHERE ${whereClauses.join(' AND ')}`

    if (options.groupBy && options.groupBy.length > 0) {
      sql += ` GROUP BY ${options.groupBy.map(g => `"${tableName}".${g}`).join(', ')}`
    }

    // Order by first measure desc by default
    const firstMeasure = options.measures[0]!
    const defaultAlias = firstMeasure.alias || `${firstMeasure.fn}_${firstMeasure.field}`
    if (options.orderBy) {
      const isDesc = options.orderBy.includes('desc')
      if (options.orderBy.includes('label')) {
        const groupField = options.groupBy?.[0]
        if (groupField) sql += ` ORDER BY "${tableName}".${groupField} ${isDesc ? 'DESC' : 'ASC'}`
      } else {
        sql += ` ORDER BY "${defaultAlias}" ${isDesc ? 'DESC' : 'ASC'}`
      }
    } else if (options.groupBy && options.groupBy.length > 0) {
      sql += ` ORDER BY "${defaultAlias}" DESC`
    }

    if (options.limit) sql += ` LIMIT ${Math.min(options.limit, 500)}`

    const rows = await db.getMany<Record<string, any>>(sql, params)

    // Grand totals (when groupBy is present)
    let total: Record<string, any> | undefined
    if (options.groupBy && options.groupBy.length > 0) {
      const totalSelect = options.measures.map(m => {
        const alias = m.alias || `${m.fn}_${m.field}`
        if (m.fn === 'count') return `COUNT("${tableName}".${m.field}) AS "${alias}"`
        return `${m.fn.toUpperCase()}("${tableName}".${m.field}) AS "${alias}"`
      }).join(', ')

      let totalSql = `SELECT ${totalSelect} FROM "${tableName}"`
      if (joinClauses.length > 0) totalSql += ' ' + joinClauses.join(' ')
      if (whereClauses.length > 0) totalSql += ` WHERE ${whereClauses.join(' AND ')}`

      total = await db.getOne<Record<string, any>>(totalSql, params) ?? undefined
    }

    return { rows, total }
  }

  static async exists(where: Record<string, any>): Promise<boolean> {
    const count = await this.count(where)
    return count > 0
  }

  static async findOne<T>(where: Record<string, any>): Promise<T | null> {
    const results = await this.findAll<T>({ where, limit: 1 })
    return results[0] || null
  }

  static async restore(id: string): Promise<boolean> {
    if (!this.options.softDelete && !this.options.paranoid) {
      throw new Error('Soft delete is not enabled for this model')
    }

    const tableName = this.getTableName()
    const params: any[] = [id]

    let sql = `UPDATE ${tableName} SET deleted_at = NULL WHERE id = $1`

    const strategy = appConfig.getTenantStrategy()
    if (strategy === 'row' && this.options.multiTenant !== false) {
      sql += ` AND tenant_id = $2`
      params.push(TenantContext.getTenantId())
    }

    const affected = await db.execute(sql, params)
    return affected > 0
  }

  static async truncate(): Promise<void> {
    const tableName = this.getTableName()
    await db.execute(`TRUNCATE TABLE ${tableName} CASCADE`)
  }

  // Server action execution — now DB-driven via Action model

  /**
   * Call a static method on this model by name.
   * Used by the dynamic action handler to dispatch server actions.
   * Group/state checks are done by the handler before calling this.
   */
  static async callMethod(methodName: string, ids: string[], params?: Record<string, any>): Promise<any> {
    const method = (this as any)[methodName]
    if (typeof method !== 'function') {
      throw new ApiValidationError(`Method not found on model: ${methodName}`)
    }
    return method.call(this, ids, params)
  }

  /**
   * @deprecated Use DB-driven actions + callMethod() instead.
   * Kept for backward compatibility during migration.
   */
  static async executeAction(actionName: string, ids: string[], params?: Record<string, any>): Promise<any> {
    const actionDef = this.actions[actionName]
    if (!actionDef) {
      throw new ApiValidationError(`Unknown action: ${actionName}`)
    }

    // Check group permissions
    if (actionDef.groups && actionDef.groups.length > 0) {
      const tenant = TenantContext.getCurrentTenant()
      const userGroups: string[] = tenant?.groups || []
      const permissions = tenant?.permissions || []
      const isSuperuser = permissions.includes('*:*') || permissions.includes('system:admin')

      if (!isSuperuser) {
        const hasGroup = actionDef.groups.some(g => userGroups.includes(g))
        if (!hasGroup) {
          throw new AccessDeniedError(
            `Action '${actionName}' requires group: ${actionDef.groups.join(' or ')}`
          )
        }
      }
    }

    // Resolve method
    const method = (this as any)[actionDef.method]
    if (typeof method !== 'function') {
      throw new ApiValidationError(`Action method not found: ${actionDef.method}`)
    }

    return method.call(this, ids, params)
  }

  /** Build domain context from the current tenant for variable resolution. */
  private static buildDomainContext() {
    const tenant = TenantContext.getCurrentTenant()
    return {
      userId: tenant?.userId,
      companyId: tenant?.companyId,
      departmentId: tenant?.departmentId,
      branchId: tenant?.branchId,
      tenantId: tenant?.tenantId,
      groups: tenant?.groups,
      locale: tenant?.locale,
      now: new Date(),
    }
  }
}
