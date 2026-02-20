import { z } from 'zod'
import { db } from '../database/connection'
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
import type { FieldDefinition, ModelMixin, ModelOptions, QueryOptions } from './base/types'

// Re-export types for backward compatibility
export type { FieldType, FieldDefinition, ModelSchema, ModelMixin, ModelOptions, QueryOptions } from './base/types'

export abstract class BaseModel<_T = unknown> {
  protected static tableName: string
  static schema: any = {}
  static options: ModelOptions = {}
  protected static validationSchema: z.ZodSchema

  // Workflow definition — override in subclasses to enable state machine validation
  static workflow?: WorkflowDefinition

  // Server actions — override in subclasses to expose named business methods via API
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

  private static models = new Map<string, typeof BaseModel>()
  private static tableCreationQueue: Array<{ model: typeof BaseModel; dependencies: string[] }> = []
  private static debug = process.env.NODE_ENV === 'development' || process.env.TEDRED_DEBUG === 'true'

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

    this.models.set(tableName, modelClass)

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

    if (this.options.multiTenant !== false) {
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

      if (val !== null && val !== undefined && typeof val === 'object' && !(val instanceof Date)) {
        // Check schema for this field (try exact key and lowercased)
        if (def && (def.type === 'jsonb' || def.type === 'json')) {
          record[key] = JSON.stringify(val)
        }
      }
    }

    // Build INSERT query
    const fields = Object.keys(record)
    const values = Object.values(record)
    const placeholders = fields.map((_, i) => `$${i + 1}`).join(', ')

    const sql = `
      INSERT INTO ${tableName} (${fields.join(', ')})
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

    // Lifecycle hook: afterCreate (mixin hooks + model hook)
    await HookRunner.runAfterCreate<T>(this, result as T, data)

    return result as T
  }

  static async findById<T>(id: string, options: QueryOptions = {}): Promise<T | null> {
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

    if (this.options.multiTenant !== false) {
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

    sql += ` FROM ${tableName}`

    // Build WHERE clause
    const whereClauses: string[] = []

    if (this.options.multiTenant !== false) {
      paramCount++
      whereClauses.push(`tenant_id = $${paramCount}`)
      params.push(TenantContext.getTenantId())
    }

    if (this.options.softDelete !== false || this.options.paranoid) {
      whereClauses.push('deleted_at IS NULL')
    }

    if (options.where) {
      for (const [field, value] of Object.entries(options.where)) {
        paramCount++
        if (value === null) {
          whereClauses.push(`${field} IS NULL`)
        } else if (Array.isArray(value)) {
          const placeholders = value.map((_, i) => `$${paramCount + i}`).join(', ')
          whereClauses.push(`${field} IN (${placeholders})`)
          params.push(...value)
          paramCount += value.length - 1
        } else {
          whereClauses.push(`${field} = $${paramCount}`)
          params.push(value)
        }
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
        paramCount++
        havingClauses.push(`${field} = $${paramCount}`)
        params.push(value)
      }
      sql += ` HAVING ${havingClauses.join(' AND ')}`
    }

    // Add ORDER BY
    if (options.orderBy) {
      if (Array.isArray(options.orderBy)) {
        sql += ` ORDER BY ${options.orderBy.join(', ')}`
      } else {
        const orderClauses = Object.entries(options.orderBy)
          .map(([field, direction]) => `${field} ${direction.toUpperCase()}`)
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
    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'update')
    }

    // Field security: strip unauthorized write fields
    data = await FieldSecurity.filterWriteFields(data as any, this.schema) as Partial<T>

    const tableName = this.getTableName()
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

      if (val !== null && val !== undefined && typeof val === 'object' && !(val instanceof Date)) {
        if (def && (def.type === 'jsonb' || def.type === 'json')) {
          updateData[key] = JSON.stringify(val)
        }
      }
    }

    // Build UPDATE query
    const fields = Object.keys(updateData)
    const values = Object.values(updateData)
    let paramCount = 2

    if (this.options.multiTenant !== false) {
      paramCount = 3
    }

    const setClauses = fields.map((field, i) => {
      if (translateMergeFields.includes(field)) {
        // Merge only the current locale into existing JSONB:
        // jsonb_set(COALESCE(field, '{}'), '{en_US}', to_jsonb($N::text))
        return `${field} = jsonb_set(COALESCE(${field}, '{}'::jsonb), '{${locale}}', to_jsonb($${paramCount + i}::text))`
      }
      return `${field} = $${paramCount + i}`
    }).join(', ')

    let sql = `UPDATE ${tableName} SET ${setClauses} WHERE id = $1`
    const params = [id]

    if (this.options.multiTenant !== false) {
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

      if (this.options.multiTenant !== false) {
        sql += ` AND tenant_id = $${params.length + 1}`
        params.push(tenantId)
      }
    } else {
      // Hard delete
      sql = `DELETE FROM ${tableName} WHERE id = $1`

      if (this.options.multiTenant !== false) {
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

      // Lifecycle hook: afterDelete (mixin hooks + model hook)
      await HookRunner.runAfterDelete(this, id, record)

      return true
    }

    return false
  }

  // Additional query methods

  static async count(where?: Record<string, any>): Promise<number> {
    // ACL check
    if (this.options.acl !== false) {
      AccessControl.enforce(this.getTableName(), 'read')
    }

    const tableName = this.getTableName()
    const params: any[] = []
    let paramCount = 0

    let sql = `SELECT COUNT(*) as count FROM ${tableName}`
    const whereClauses: string[] = []

    if (this.options.multiTenant !== false) {
      paramCount++
      whereClauses.push(`tenant_id = $${paramCount}`)
      params.push(TenantContext.getTenantId())
    }

    if (this.options.softDelete !== false || this.options.paranoid) {
      whereClauses.push('deleted_at IS NULL')
    }

    if (where) {
      for (const [field, value] of Object.entries(where)) {
        paramCount++
        whereClauses.push(`${field} = $${paramCount}`)
        params.push(value)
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

    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(' AND ')}`
    }

    const result = await db.getOne<{ count: string }>(sql, params)
    return parseInt(result?.count || '0')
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

    if (this.options.multiTenant !== false) {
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

  // Server action execution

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
}
