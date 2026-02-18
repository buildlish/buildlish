import { z } from 'zod'
import { db } from '../database/connection'
import { TenantContext } from '../database/tenant'
import { AuditLog } from '../database/audit'
import { eventBus } from '../events'
import { cache } from '../cache'
import { logger } from '../logger'

// All supported field types
export type FieldType =
  // Text types
  | 'string'        // VARCHAR(255)
  | 'text'          // TEXT
  | 'char'          // CHAR(n)
  | 'varchar'       // VARCHAR(n)

  // Numeric types
  | 'integer'       // INTEGER
  | 'bigint'        // BIGINT
  | 'smallint'      // SMALLINT
  | 'decimal'       // DECIMAL(precision, scale)
  | 'numeric'       // NUMERIC(precision, scale)
  | 'real'          // REAL
  | 'float'         // FLOAT
  | 'double'        // DOUBLE PRECISION
  | 'serial'        // SERIAL
  | 'bigserial'     // BIGSERIAL

  // Boolean
  | 'boolean'       // BOOLEAN

  // Date/Time types
  | 'date'          // DATE
  | 'time'          // TIME
  | 'timestamp'     // TIMESTAMP
  | 'timestamptz'   // TIMESTAMPTZ
  | 'interval'      // INTERVAL

  // JSON types
  | 'json'          // JSON
  | 'jsonb'         // JSONB

  // UUID
  | 'uuid'          // UUID

  // Binary
  | 'bytea'         // BYTEA
  | 'blob'          // BYTEA alias

  // Special types
  | 'array'         // ARRAY
  | 'enum'          // Custom ENUM
  | 'point'         // POINT
  | 'line'          // LINE
  | 'polygon'       // POLYGON
  | 'inet'          // INET
  | 'cidr'          // CIDR
  | 'macaddr'       // MACADDR
  | 'money'         // MONEY
  | 'xml'           // XML

  // Alias types
  | 'number'        // INTEGER alias
  | 'datetime'      // TIMESTAMPTZ alias

  // Custom types
  | 'email'         // VARCHAR(255) with validation
  | 'url'           // TEXT with validation
  | 'phone'         // VARCHAR(50) with validation
  | 'password'      // VARCHAR(255) - hashed
  | 'slug'          // VARCHAR(255) - URL safe
  | 'color'         // VARCHAR(7) - hex color
  | 'relation'      // Foreign key reference

export interface FieldDefinition {
  type: FieldType
  required?: boolean
  unique?: boolean
  primary?: boolean
  default?: any
  index?: boolean
  length?: number
  precision?: number
  scale?: number
  reference?: {
    table: string
    field?: string
    onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION'
    onUpdate?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION'
  }
  enum?: string[]
  enumName?: string
  array?: boolean
  arrayType?: string
  check?: string
  validation?: z.ZodSchema
  computed?: string
  virtual?: boolean
}

export interface ModelSchema {
  [key: string]: FieldDefinition
}

export interface ModelOptions {
  tableName?: string
  schema?: string
  timestamps?: boolean
  softDelete?: boolean
  multiTenant?: boolean
  audit?: boolean
  cache?: boolean
  paranoid?: boolean
  underscored?: boolean
  indexes?: Array<{
    fields: string[]
    unique?: boolean
    type?: 'btree' | 'hash' | 'gin' | 'gist'
    where?: string
  }>
  constraints?: Array<{
    type: 'check' | 'unique' | 'foreign'
    fields?: string[]
    check?: string
    reference?: string
  }>
  triggers?: Array<{
    name: string
    when: 'before' | 'after'
    event: 'insert' | 'update' | 'delete'
    forEach?: 'row' | 'statement'
    function: string
  }>
}

export interface QueryOptions {
  where?: Record<string, any>
  select?: string[] | Record<string, boolean>
  include?: Record<string, boolean | QueryOptions>
  exclude?: string[]
  orderBy?: Record<string, 'asc' | 'desc'> | string[]
  groupBy?: string[]
  having?: Record<string, any>
  limit?: number
  offset?: number
  raw?: boolean
  transaction?: any
  lock?: 'update' | 'share' | 'none'
  cache?: boolean | number
  distinct?: boolean | string[]
}

export abstract class BaseModel<_T = unknown> {
  protected static tableName: string
  static schema: any = {}
  static options: ModelOptions = {}
  protected static validationSchema: z.ZodSchema
  private static models = new Map<string, typeof BaseModel>()
  private static tablesCreated = new Set<string>()
  private static enumsCreated = new Set<string>()
  private static tableCreationQueue: Array<{ model: typeof BaseModel; dependencies: string[] }> = []
  private static debug = process.env.NODE_ENV === 'development' || process.env.TEDRED_DEBUG === 'true'

  static getModelDependencies(modelClass: typeof BaseModel): string[] {
    const dependencies: string[] = []
    const schema = modelClass.schema

    for (const [_field, definition] of Object.entries(schema) as [string, FieldDefinition][]) {
      if (definition.reference) {
        dependencies.push(definition.reference.table)
      }
    }

    return [...new Set(dependencies)] // Remove duplicates
  }

  static register(modelClass: typeof BaseModel) {
    const tableName = modelClass.getTableName()
    this.models.set(tableName, modelClass)

    // Add to creation queue with dependencies
    const dependencies = this.getModelDependencies(modelClass)
    this.tableCreationQueue.push({ model: modelClass, dependencies })

    if (this.debug) {
      logger.info(`📝 Model registered: ${tableName} with dependencies: [${dependencies.join(', ')}]`)
    }
  }

  static async createAllTables() {
    if (this.debug) {
      logger.info('🚀 Starting automatic table creation with dependency resolution...')
    }

    // Sort models by dependencies (topological sort)
    const sortedModels = this.topologicalSort()

    // Create tables in dependency order but without foreign key constraints
    for (const { model } of sortedModels) {
      await this.createTableWithoutConstraints(model)
    }

    // Add foreign key constraints after all tables exist
    for (const { model } of sortedModels) {
      await this.addForeignKeyConstraints(model)
    }

    if (this.debug) {
      logger.info('✅ All tables created successfully with proper dependency handling')
    }
  }

  static getTableName(): string {
    return this.options?.tableName || this.name.toLowerCase()
  }

  static topologicalSort(): Array<{ model: typeof BaseModel; dependencies: string[] }> {
    const sorted: Array<{ model: typeof BaseModel; dependencies: string[] }> = []
    const visited = new Set<string>()
    const visiting = new Set<string>()

    const visit = (item: { model: typeof BaseModel; dependencies: string[] }) => {
      const tableName = item.model.getTableName()

      if (visiting.has(tableName)) {
        if (this.debug) {
          logger.warn(`⚠️  Circular dependency detected involving table: ${tableName}`)
        }
        return // Skip circular dependencies
      }

      if (visited.has(tableName)) {
        return
      }

      visiting.add(tableName)

      // Visit dependencies first
      for (const dep of item.dependencies) {
        const depItem = this.tableCreationQueue.find(i => i.model.getTableName() === dep)
        if (depItem) {
          visit(depItem)
        }
      }

      visiting.delete(tableName)
      visited.add(tableName)
      sorted.push(item)
    }

    for (const item of this.tableCreationQueue) {
      visit(item)
    }

    if (this.debug) {
      const sortedNames = sorted.map(item => item.model.getTableName())
      logger.info(`📋 Table creation order: ${sortedNames.join(' → ')}`)
    }

    return sorted
  }

  static async createTableWithoutConstraints(modelClass: typeof BaseModel) {
    const tableName = modelClass.getTableName()
    const schema = modelClass.schema
    const options = modelClass.options || {}

    if (this.tablesCreated.has(tableName)) {
      if (this.debug) {
        logger.info(`⏭️  Table ${tableName} already exists, skipping...`)
      }
      return
    }

    try {
      if (this.debug) {
        logger.info(`🔨 Creating table: ${tableName}`)
      }

      // Create ENUMs first
      await this.createEnums(schema, modelClass)

      // Check if table exists
      const exists = await this.tableExists(tableName)
      if (exists) {
        if (this.debug) {
          logger.info(`✅ Table ${tableName} already exists`)
        }
        // Ensure timestamp columns exist on existing tables
        await this.ensureTimestampColumns(tableName, options)
        // Add any new schema columns that don't exist yet
        await this.ensureSchemaColumns(tableName, schema, modelClass)
        this.tablesCreated.add(tableName)
        return
      }

      // Build and execute CREATE TABLE (without foreign key constraints)
      const sql = this.buildCreateTableSQL(tableName, schema, options, false)

      if (this.debug) {
        logger.debug(`SQL for ${tableName}:\n${sql}`)
      }

      await db.execute(sql)

      // Create indexes
      if (options.indexes) {
        for (const index of options.indexes) {
          await this.createIndex(tableName, index)
        }
      }

      // Create triggers
      if (options.triggers) {
        for (const trigger of options.triggers) {
          await this.createTrigger(tableName, trigger)
        }
      }

      this.tablesCreated.add(tableName)

      if (this.debug) {
        logger.info(`✅ Table ${tableName} created successfully`)
      }
    } catch (error: any) {
      // Handle "already exists" (42P07) and pg_type duplicate (23505) from concurrent createAllTables calls
      if (error.code === '42P07' || error.code === '23505' || error.message.includes('already exists')) {
        this.tablesCreated.add(tableName)
      } else {
        logger.error(`❌ Failed to create table ${tableName}:`, error)
        throw error
      }
    }
  }

  static async addForeignKeyConstraints(modelClass: typeof BaseModel) {
    const tableName = modelClass.getTableName()
    const schema = modelClass.schema

    try {
      if (this.debug) {
        logger.info(`🔗 Adding foreign key constraints for: ${tableName}`)
      }

      for (const [field, definition] of Object.entries(schema) as [string, FieldDefinition][]) {
        if (definition.reference) {
          await this.addForeignKeyConstraint(tableName, field, definition)
        }
      }

      if (this.debug) {
        logger.info(`✅ Foreign key constraints added for: ${tableName}`)
      }
    } catch (error: any) {
      if (this.debug) {
        logger.warn(`⚠️  Some foreign key constraints may already exist for ${tableName}:`, error.message)
      }
    }
  }

  static async addForeignKeyConstraint(
    tableName: string,
    field: string,
    definition: FieldDefinition
  ) {
    const ref = definition.reference!
    const constraintName = `${tableName}_${field}_fkey`
    const refField = ref.field || 'id'

    const sql = `
      ALTER TABLE ${tableName}
      ADD CONSTRAINT ${constraintName}
      FOREIGN KEY (${field}) REFERENCES ${ref.table}(${refField})
      ON DELETE ${ref.onDelete || 'CASCADE'}
      ON UPDATE ${ref.onUpdate || 'CASCADE'}
    `

    try {
      await db.execute(sql)
      if (this.debug) {
        logger.debug(`🔗 Added FK constraint: ${tableName}.${field} → ${ref.table}.${refField}`)
      }
    } catch (error: any) {
      // 42710 = duplicate_object (constraint already exists)
      if (error.code !== '42710' && !error.message.includes('already exists')) {
        throw error
      }
    }
  }

  static async tableExists(tableName: string): Promise<boolean> {
    const sql = `
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = $1
      )
    `
    const result = await db.getOne<{ exists: boolean }>(sql, [tableName])
    return result?.exists || false
  }

  static async createTable(modelClass: typeof BaseModel) {
    // Legacy method - now just calls the new approach
    await this.createTableWithoutConstraints(modelClass)
    await this.addForeignKeyConstraints(modelClass)
  }

  private static async createEnums(schema: ModelSchema, modelClass?: typeof BaseModel) {
    for (const [field, definition] of Object.entries(schema)) {
      if (definition.type === 'enum' && definition.enum) {
        const enumName = definition.enumName || `${modelClass?.getTableName() || 'unknown'}_${field}_enum`

        if (!this.enumsCreated.has(enumName)) {
          const values = definition.enum.map(v => `'${v}'`).join(', ')
          const sql = `CREATE TYPE ${enumName} AS ENUM (${values})`

          try {
            await db.execute(sql)
            this.enumsCreated.add(enumName)
            if (this.debug) {
              logger.debug(`📝 Created enum: ${enumName}`)
            }
          } catch (error: any) {
            if (error.code === '42710' || error.message.includes('already exists')) {
              this.enumsCreated.add(enumName)
              if (this.debug) {
                logger.debug(`📝 Enum already exists: ${enumName}`)
              }
            } else {
              throw error
            }
          }
        }
      }
    }
  }

  private static buildCreateTableSQL(
    tableName: string,
    schema: ModelSchema,
    options: ModelOptions,
    includeForeignKeys = true
  ): string {
    const columns: string[] = []

    // Add primary key if not defined in schema
    const hasPrimaryKey = Object.values(schema).some(f => f.primary)
    if (!hasPrimaryKey) {
      columns.push('id UUID PRIMARY KEY DEFAULT gen_random_uuid()')
    }

    // Add multi-tenant field
    if (options.multiTenant !== false) {
      columns.push('tenant_id UUID NOT NULL')
    }

    // Timestamp-related fields managed by the framework — skip from schema iteration
    // to avoid column name mismatch (e.g. schema 'createdAt' → PG 'createdat' vs create() using 'created_at')
    const managedTimestampFields = new Set([
      'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
      'created_at', 'updated_at', 'created_by', 'updated_by'
    ])

    // Add schema fields (skip managed timestamp fields — they're added below with correct names)
    for (const [field, definition] of Object.entries(schema)) {
      if (!definition.virtual && !(options.timestamps !== false && managedTimestampFields.has(field))) {
        columns.push(this.buildColumnSQL(field, definition))
      }
    }

    // Add timestamp fields with consistent snake_case names (matching create()/update() methods)
    if (options.timestamps !== false) {
      columns.push('created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP')
      columns.push('updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP')
      columns.push('created_by UUID')
      columns.push('updated_by UUID')
    }

    // Add soft delete field
    if (options.softDelete !== false || options.paranoid) {
      columns.push('deleted_at TIMESTAMPTZ')
    }

    // Add constraints
    const constraints: string[] = []

    // Add unique constraints
    const uniqueFields = Object.entries(schema)
      .filter(([_, def]) => def.unique && !def.primary)
      .map(([field, _]) => field)

    if (uniqueFields.length > 0) {
      for (const field of uniqueFields) {
        constraints.push(`CONSTRAINT ${tableName}_${field}_unique UNIQUE (${field})`)
      }
    }

    // Add foreign key constraints only if requested
    if (includeForeignKeys) {
      for (const [field, definition] of Object.entries(schema)) {
        if (definition.reference) {
          const ref = definition.reference
          const refField = ref.field || 'id'
          constraints.push(
            `CONSTRAINT ${tableName}_${field}_fkey FOREIGN KEY (${field}) ` +
            `REFERENCES ${ref.table}(${refField}) ` +
            `ON DELETE ${ref.onDelete || 'CASCADE'} ` +
            `ON UPDATE ${ref.onUpdate || 'CASCADE'}`
          )
        }
      }
    }

    // Add custom constraints
    if (options.constraints) {
      for (const constraint of options.constraints) {
        if (constraint.type === 'check' && constraint.check) {
          constraints.push(`CONSTRAINT ${tableName}_check CHECK (${constraint.check})`)
        }
      }
    }

    const allItems = [...columns, ...constraints]
    const schemaPrefix = options.schema ? `${options.schema}.` : ''

    return `
      CREATE TABLE IF NOT EXISTS ${schemaPrefix}${tableName} (
        ${allItems.join(',\n        ')}
      )
    `
  }

  private static buildColumnSQL(field: string, def: FieldDefinition): string {
    const underscored = this.options.underscored
    const columnName = underscored ? field.replace(/[A-Z]/g, m => `_${m.toLowerCase()}`) : field

    let sql = `${columnName} `

    // Add column type
    sql += this.getSQLType(field, def)

    // Add array modifier
    if (def.array) {
      sql += '[]'
    }

    // Add constraints
    if (def.primary) {
      sql += ' PRIMARY KEY'
    }

    if (def.required && !def.primary) {
      sql += ' NOT NULL'
    }

    // Add default value (handle both explicit defaults and auto UUID generation)
    const shouldAddDefault = def.default !== undefined && def.default !== ''
    const shouldAddUuidDefault = def.primary && def.type === 'uuid' && def.default === undefined

    if (shouldAddDefault || shouldAddUuidDefault) {
      sql += ' DEFAULT '
      if (shouldAddUuidDefault) {
        sql += 'gen_random_uuid()'
      } else if (shouldAddDefault) {
        if (typeof def.default === 'function') {
          sql += `${def.default.name}()`
        } else if (typeof def.default === 'string') {
          // Don't quote function calls like gen_random_uuid() or CURRENT_TIMESTAMP
          if (def.default.includes('()') || def.default === 'CURRENT_TIMESTAMP' || def.default === 'NOW()') {
            sql += def.default
          } else {
            sql += `'${def.default}'`
          }
        } else if (def.default === null) {
          sql += 'NULL'
        } else if (Array.isArray(def.default)) {
          // Handle array defaults for JSONB
          sql += `'${JSON.stringify(def.default)}'::JSONB`
        } else if (typeof def.default === 'object') {
          // Handle object defaults for JSONB
          sql += `'${JSON.stringify(def.default)}'::JSONB`
        } else {
          sql += def.default
        }
      }
    }

    if (def.check) {
      sql += ` CHECK (${def.check})`
    }

    return sql
  }

  private static getSQLType(field: string, def: FieldDefinition): string {
    switch (def.type) {
      // Text types
      case 'string':
        return `VARCHAR(${def.length || 255})`
      case 'text':
        return 'TEXT'
      case 'char':
        return `CHAR(${def.length || 1})`
      case 'varchar':
        return `VARCHAR(${def.length || 255})`

      // Numeric types
      case 'integer':
        return 'INTEGER'
      case 'bigint':
        return 'BIGINT'
      case 'smallint':
        return 'SMALLINT'
      case 'decimal':
      case 'numeric':
        return `DECIMAL(${def.precision || 10}, ${def.scale || 2})`
      case 'real':
        return 'REAL'
      case 'float':
        return 'FLOAT'
      case 'double':
        return 'DOUBLE PRECISION'
      case 'serial':
        return 'SERIAL'
      case 'bigserial':
        return 'BIGSERIAL'

      // Boolean
      case 'boolean':
        return 'BOOLEAN'

      // Date/Time
      case 'date':
        return 'DATE'
      case 'time':
        return 'TIME'
      case 'timestamp':
        return 'TIMESTAMP'
      case 'timestamptz':
        return 'TIMESTAMPTZ'
      case 'interval':
        return 'INTERVAL'

      // JSON
      case 'json':
        return 'JSON'
      case 'jsonb':
        return 'JSONB'

      // UUID
      case 'uuid':
        return 'UUID'

      // Binary
      case 'bytea':
      case 'blob':
        return 'BYTEA'

      // Geometric
      case 'point':
        return 'POINT'
      case 'line':
        return 'LINE'
      case 'polygon':
        return 'POLYGON'

      // Network
      case 'inet':
        return 'INET'
      case 'cidr':
        return 'CIDR'
      case 'macaddr':
        return 'MACADDR'

      // Other
      case 'money':
        return 'MONEY'
      case 'xml':
        return 'XML'

      // Custom types
      case 'email':
        return 'VARCHAR(255)'
      case 'url':
        return 'TEXT'
      case 'phone':
        return 'VARCHAR(50)'
      case 'password':
        return 'VARCHAR(255)'
      case 'slug':
        return 'VARCHAR(255)'
      case 'color':
        return 'VARCHAR(7)'

      // Alias types
      case 'number':
        return 'INTEGER'
      case 'datetime':
        return 'TIMESTAMPTZ'

      // Enum
      case 'enum':
        return def.enumName || `${this.getTableName()}_${field}_enum`

      // Array types
      case 'array': {
        const innerType = def.arrayType || 'string'
        switch (innerType) {
          case 'string': return 'TEXT[]'
          case 'integer': return 'INTEGER[]'
          case 'uuid': return 'UUID[]'
          case 'boolean': return 'BOOLEAN[]'
          default: return 'TEXT[]'
        }
      }

      // Relation
      case 'relation':
        return 'UUID'

      default:
        return 'VARCHAR(255)'
    }
  }

  private static async ensureTimestampColumns(tableName: string, options: ModelOptions) {
    if (options.timestamps === false) return

    try {
      // Check existing columns
      const result = await db.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = $1
      `, [tableName])

      const existingColumns = new Set(result.rows.map((row: any) => row.column_name))

      // Add missing timestamp columns
      const columnsToAdd: string[] = []

      if (!existingColumns.has('created_at')) {
        columnsToAdd.push('ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP')
      }
      if (!existingColumns.has('updated_at')) {
        columnsToAdd.push('ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP')
      }
      if (!existingColumns.has('created_by')) {
        columnsToAdd.push('ADD COLUMN IF NOT EXISTS created_by UUID')
      }
      if (!existingColumns.has('updated_by')) {
        columnsToAdd.push('ADD COLUMN IF NOT EXISTS updated_by UUID')
      }

      if (columnsToAdd.length > 0) {
        const alterSql = `ALTER TABLE ${tableName} ${columnsToAdd.join(', ')}`
        await db.execute(alterSql)
        if (this.debug) {
          logger.info(`✅ Added timestamp columns to ${tableName}`)
        }
      }
    } catch (error: any) {
      if (this.debug) {
        logger.warn(`⚠️  Could not add timestamp columns to ${tableName}:`, error.message)
      }
    }
  }

  /**
   * Compares model schema against existing DB columns and adds any missing ones.
   * This enables automatic schema upgrades when new fields are added to a model.
   */
  private static async ensureSchemaColumns(
    tableName: string,
    schema: ModelSchema,
    modelClass: typeof BaseModel
  ) {
    try {
      const result = await db.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = $1
      `, [tableName])

      const existingColumns = new Set(result.rows.map((row: any) => row.column_name))
      const columnsToAdd: string[] = []

      // Timestamp fields managed by the framework — skip to avoid creating duplicate columns
      const managedTimestampFields = new Set([
        'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
        'created_at', 'updated_at', 'created_by', 'updated_by'
      ])

      for (const [field, definition] of Object.entries(schema)) {
        if (definition.virtual) continue

        // Skip managed timestamp fields — handled by ensureTimestampColumns
        const options = modelClass.options || {}
        if (options.timestamps !== false && managedTimestampFields.has(field)) continue

        // Convert camelCase field name to snake_case column name if underscored
        const underscored = modelClass.options?.underscored
        const columnName = underscored
          ? field.replace(/[A-Z]/g, m => `_${m.toLowerCase()}`)
          : field

        if (!existingColumns.has(columnName)) {
          // Build column definition (reuse buildColumnSQL but strip PRIMARY KEY / NOT NULL for safety)
          let colType = this.getSQLType.call(modelClass, field, definition as any)

          // For enums, create the type first if needed
          if (definition.type === 'enum' && definition.enumName) {
            const enumValues = (definition.enum || []).map((v: string) => `'${v}'`).join(', ')
            await db.execute(`
              DO $$ BEGIN
                CREATE TYPE ${definition.enumName} AS ENUM (${enumValues});
              EXCEPTION WHEN duplicate_object THEN null;
              END $$
            `).catch(() => {})
          }

          let colSql = `ADD COLUMN IF NOT EXISTS ${columnName} ${colType}`

          // Add default if specified
          if (definition.default !== undefined && definition.default !== '') {
            const def = definition.default
            if (typeof def === 'string') {
              if (def.includes('()') || def === 'CURRENT_TIMESTAMP' || def === 'NOW()') {
                colSql += ` DEFAULT ${def}`
              } else {
                colSql += ` DEFAULT '${def}'`
              }
            } else if (typeof def === 'boolean' || typeof def === 'number') {
              colSql += ` DEFAULT ${def}`
            }
          }

          columnsToAdd.push(colSql)
        }
      }

      if (columnsToAdd.length > 0) {
        const alterSql = `ALTER TABLE ${tableName} ${columnsToAdd.join(', ')}`
        await db.execute(alterSql)
        logger.info(`✅ Added ${columnsToAdd.length} new column(s) to ${tableName}`)
      }
    } catch (error: any) {
      logger.warn(`⚠️  Could not ensure schema columns for ${tableName}:`, error.message)
    }
  }

  private static async createIndex(
    tableName: string,
    index: NonNullable<ModelOptions['indexes']>[0]
  ) {
    const indexName = `idx_${tableName}_${index.fields.join('_')}`
    const unique = index.unique ? 'UNIQUE' : ''
    const type = index.type ? `USING ${index.type}` : ''
    const where = index.where ? `WHERE ${index.where}` : ''

    const sql = `
      CREATE ${unique} INDEX IF NOT EXISTS ${indexName}
      ON ${tableName} ${type}
      (${index.fields.join(', ')})
      ${where}
    `

    await db.execute(sql)
  }

  private static async createTrigger(
    tableName: string,
    trigger: NonNullable<ModelOptions['triggers']>[0]
  ) {
    const sql = `
      CREATE TRIGGER ${trigger.name}
      ${trigger.when.toUpperCase()} ${trigger.event.toUpperCase()}
      ON ${tableName}
      FOR EACH ${trigger.forEach || 'ROW'}
      EXECUTE FUNCTION ${trigger.function}()
    `

    try {
      await db.execute(sql)
    } catch (error: any) {
      if (!error.message.includes('already exists')) {
        throw error
      }
    }
  }

  // CRUD Operations

  /**
   * Maps lowercase PostgreSQL column names back to camelCase schema field names.
   * PostgreSQL lowercases all unquoted identifiers, so "stageId" becomes "stageid".
   * This method restores the original casing defined in the model schema.
   */
  static transformRow<T>(row: any): T {
    if (!row) return row
    const schema = (this as any).schema || {}

    // Build lowercase → camelCase mapping from schema keys
    const columnToField: Record<string, string> = {}
    for (const field of Object.keys(schema)) {
      columnToField[field.toLowerCase()] = field
    }

    const result: any = {}
    for (const [key, value] of Object.entries(row)) {
      result[columnToField[key] || key] = value
    }
    return result as T
  }

  static transformRows<T>(rows: any[]): T[] {
    return rows.map(row => this.transformRow<T>(row))
  }

  static async create<T>(data: Partial<T>): Promise<T> {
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
    for (const key of Object.keys(record)) {
      const val = record[key]
      if (val !== null && val !== undefined && typeof val === 'object' && !(val instanceof Date)) {
        // Check schema for this field (try exact key and lowercased)
        const def = schema[key] || schema[key.toLowerCase()]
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

    return result as T
  }

  static async findById<T>(id: string, options: QueryOptions = {}): Promise<T | null> {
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

    const rawResult = await db.getOne<T>(sql, params)
    const result = rawResult ? this.transformRow<T>(rawResult) : null

    // Cache result
    if (result && this.options.cache !== false) {
      await cache.set(`${tableName}:${id}`, result, 3600)
    }

    return result
  }

  static async findAll<T>(options: QueryOptions = {}): Promise<T[]> {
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
    const tableName = this.getTableName()
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    // Get old value for audit
    const oldValue = await this.findById(id)
    if (!oldValue) return null

    // Validate data
    if (this.validationSchema) {
      data = (this.validationSchema as any).partial().parse(data)
    }

    const updateData: any = { ...data }

    if (this.options.timestamps !== false) {
      updateData.updated_at = new Date()
      updateData.updated_by = userId
    }

    // Serialize JSONB values (same as create)
    const schema = (this as any).schema || {}
    for (const key of Object.keys(updateData)) {
      const val = updateData[key]
      if (val !== null && val !== undefined && typeof val === 'object' && !(val instanceof Date)) {
        const def = schema[key] || schema[key.toLowerCase()]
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

    const setClauses = fields.map((field, i) =>
      `${field} = $${paramCount + i}`
    ).join(', ')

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
    }

    return updated
  }

  static async delete(id: string, force = false): Promise<boolean> {
    const tableName = this.getTableName()
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    const record = await this.findById(id)
    if (!record) return false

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

      return true
    }

    return false
  }

  // Additional query methods

  static async count(where?: Record<string, any>): Promise<number> {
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
}