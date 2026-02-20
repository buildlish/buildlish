import { db } from '../../database/connection'
import { logger } from '../../logger'
import type { FieldDefinition, ModelSchema, ModelOptions } from './types'
import { SchemaBuilder } from './SchemaBuilder'

/**
 * Manages all DDL operations: table creation, FK constraints, auto-migration, indexes, triggers.
 */
export class DDLManager {
  private static tablesCreated = new Set<string>()
  private static enumsCreated = new Set<string>()
  private static debug = process.env.NODE_ENV === 'development' || process.env.TEDRED_DEBUG === 'true'

  static async createAllTables(
    queue: Array<{ model: any; dependencies: string[] }>
  ): Promise<void> {
    if (this.debug) {
      logger.info('🚀 Starting automatic table creation with dependency resolution...')
    }

    // Sort models by dependencies (topological sort)
    const sortedModels = this.topologicalSort(queue)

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

  static topologicalSort(
    queue: Array<{ model: any; dependencies: string[] }>
  ): Array<{ model: any; dependencies: string[] }> {
    const sorted: Array<{ model: any; dependencies: string[] }> = []
    const visited = new Set<string>()
    const visiting = new Set<string>()
    const circularDeps = new Set<string>()

    const visit = (item: { model: any; dependencies: string[] }) => {
      const tableName = item.model.getTableName()

      if (visiting.has(tableName)) {
        circularDeps.add(tableName)
        return // Skip circular dependencies — handled by two-phase FK creation
      }

      if (visited.has(tableName)) {
        return
      }

      visiting.add(tableName)

      // Visit dependencies first
      for (const dep of item.dependencies) {
        const depItem = queue.find((i: any) => i.model.getTableName() === dep)
        if (depItem) {
          visit(depItem)
        }
      }

      visiting.delete(tableName)
      visited.add(tableName)
      sorted.push(item)
    }

    for (const item of queue) {
      visit(item)
    }

    if (this.debug) {
      if (circularDeps.size > 0) {
        logger.info(`🔄 Circular FK references (handled via deferred constraints): ${[...circularDeps].join(', ')}`)
      }
      const sortedNames = sorted.map(item => item.model.getTableName())
      logger.info(`📋 Table creation order: ${sortedNames.join(' → ')}`)
    }

    return sorted
  }

  static async createTableWithoutConstraints(modelClass: any): Promise<void> {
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
      const sql = SchemaBuilder.buildCreateTableSQL(tableName, schema, options, false)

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

  static async addForeignKeyConstraints(modelClass: any): Promise<void> {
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
  ): Promise<void> {
    const ref = definition.reference!
    const constraintName = `${tableName}_${field}_fkey`
    const refField = ref.field || 'id'

    const sql = `
      DO $$ BEGIN
        ALTER TABLE ${tableName}
        ADD CONSTRAINT ${constraintName}
        FOREIGN KEY (${field}) REFERENCES ${ref.table}(${refField})
        ON DELETE ${ref.onDelete || 'CASCADE'}
        ON UPDATE ${ref.onUpdate || 'CASCADE'};
      EXCEPTION
        WHEN duplicate_object THEN null;
        WHEN foreign_key_violation THEN
          RAISE WARNING 'FK data violation: %.% → %.% — orphaned rows exist', '${tableName}', '${field}', '${ref.table}', '${refField}';
        WHEN OTHERS THEN
          RAISE WARNING 'FK constraint failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
      END $$
    `

    try {
      await db.execute(sql)
      if (this.debug) {
        logger.debug(`🔗 Added FK constraint: ${tableName}.${field} → ${ref.table}.${refField}`)
      }
    } catch (error: any) {
      logger.warn(`⚠️ FK constraint issue for ${constraintName}: ${error.message}`)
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

  static async createEnums(schema: ModelSchema, modelClass?: any): Promise<void> {
    for (const [field, definition] of Object.entries(schema)) {
      if (definition.type === 'enum' && definition.enum) {
        const enumName = definition.enumName || `${modelClass?.getTableName() || 'unknown'}_${field}_enum`

        if (!this.enumsCreated.has(enumName)) {
          const values = definition.enum.map(v => `'${v}'`).join(', ')
          const sql = `DO $$ BEGIN CREATE TYPE ${enumName} AS ENUM (${values}); EXCEPTION WHEN duplicate_object THEN null; END $$`

          try {
            await db.execute(sql)
            this.enumsCreated.add(enumName)
            if (this.debug) {
              logger.debug(`📝 Created/verified enum: ${enumName}`)
            }
          } catch (error: any) {
            this.enumsCreated.add(enumName)
            logger.warn(`⚠️ Enum creation issue for ${enumName}: ${error.message}`)
          }
        }
      }
    }
  }

  static async ensureTimestampColumns(tableName: string, options: ModelOptions): Promise<void> {
    if (options.timestamps === false) return

    try {
      const result = await db.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = $1
      `, [tableName])

      const existingColumns = new Set(result.rows.map((row: any) => row.column_name))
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

  static async ensureSchemaColumns(
    tableName: string,
    schema: ModelSchema,
    modelClass: any
  ): Promise<void> {
    try {
      const result = await db.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_name = $1
      `, [tableName])

      const existingColumns = new Set(result.rows.map((row: any) => row.column_name))
      const columnsToAdd: string[] = []

      const managedTimestampFields = new Set([
        'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
        'created_at', 'updated_at', 'created_by', 'updated_by'
      ])

      for (const [field, definition] of Object.entries(schema)) {
        if (definition.virtual) continue

        const options = modelClass.options || {}
        if (options.timestamps !== false && managedTimestampFields.has(field)) continue

        const underscored = modelClass.options?.underscored
        const columnName = underscored
          ? field.replace(/[A-Z]/g, m => `_${m.toLowerCase()}`)
          : field

        if (!existingColumns.has(columnName)) {
          let colType = SchemaBuilder.getSQLType(tableName, field, definition)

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

  static async createIndex(
    tableName: string,
    index: NonNullable<ModelOptions['indexes']>[0]
  ): Promise<void> {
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

  static async createTrigger(
    tableName: string,
    trigger: NonNullable<ModelOptions['triggers']>[0]
  ): Promise<void> {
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
}
