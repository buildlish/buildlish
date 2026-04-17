import crypto from 'crypto'
import { db } from '../../database/connection'
import { logger } from '../../logger'
import type { FieldDefinition, ModelSchema, ModelOptions } from './types'
import { SchemaBuilder } from './SchemaBuilder'

/**
 * Manages all DDL operations: table creation, FK constraints, auto-migration, indexes, triggers.
 *
 * Per-table schema fingerprinting: on each startup, a SHA-256 hash of each model's schema
 * is compared against the value stored in `_schema_versions`. Only tables whose schema
 * actually changed get DDL sync — saving hundreds of DB queries on a normal restart.
 * A fresh DDL sync only runs when models are added/changed or on the very first boot.
 */
export class DDLManager {
  private static tablesCreated = new Set<string>()
  private static enumsCreated = new Set<string>()
  private static debug = process.env.NODE_ENV === 'development' || process.env.BUILDLISH_DEBUG === 'true'

  /**
   * Compute a deterministic fingerprint for a single model's schema.
   */
  private static computeModelFingerprint(model: any): string {
    const tableName = model.getTableName()
    const schema = model.schema || {}
    const options = model.options || {}
    const data = JSON.stringify({
      t: tableName,
      s: schema,
      i: options.indexes,
      tr: options.triggers,
      ts: options.timestamps,
      sd: options.softDelete,
      p: options.paranoid,
      u: options.underscored,
      c: options.constraints,
      mt: options.multiTenant,
      sch: options.schema,
    })
    return crypto.createHash('sha256').update(data).digest('hex').slice(0, 16)
  }

  /** Cached per-table fingerprints loaded from DB (loaded once per process) */
  private static storedFingerprints: Map<string, string> | null = null

  /**
   * Load all stored per-table fingerprints from the _schema_versions table.
   */
  private static async loadStoredFingerprints(): Promise<Map<string, string>> {
    if (this.storedFingerprints) return this.storedFingerprints

    this.storedFingerprints = new Map()
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS _schema_versions (
          table_name VARCHAR(100) PRIMARY KEY,
          fingerprint VARCHAR(16) NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        )
      `)
      const rows = await db.query(`SELECT table_name, fingerprint FROM _schema_versions`)
      for (const row of rows.rows || []) {
        this.storedFingerprints.set(row.table_name, row.fingerprint)
      }
    } catch {
      // Table doesn't exist yet — first boot
    }
    return this.storedFingerprints
  }

  /**
   * Save per-table fingerprints after DDL sync.
   */
  private static async saveFingerprints(fingerprints: Map<string, string>): Promise<void> {
    try {
      for (const [tableName, fp] of fingerprints) {
        await db.execute(`
          INSERT INTO _schema_versions (table_name, fingerprint, updated_at)
          VALUES ($1, $2, CURRENT_TIMESTAMP)
          ON CONFLICT (table_name) DO UPDATE SET fingerprint = $2, updated_at = CURRENT_TIMESTAMP
        `, [tableName, fp])
      }
    } catch (err: any) {
      logger.warn('Could not save schema fingerprints:', err.message)
    }
  }

  static async createAllTables(
    queue: Array<{ model: any; dependencies: string[] }>
  ): Promise<void> {
    // Filter out tables already processed in this session (from a previous call)
    const newModels = queue.filter(({ model }) => !this.tablesCreated.has(model.getTableName()))
    if (newModels.length === 0) {
      logger.info(`⏭️  All ${queue.length} tables already processed this session, skipping`)
      return
    }

    // ── Per-table fingerprint check ──
    const stored = await this.loadStoredFingerprints()
    const modelsNeedingDDL: Array<{ model: any; dependencies: string[] }> = []
    const currentFingerprints = new Map<string, string>()

    for (const entry of newModels) {
      const tableName = entry.model.getTableName()
      const fp = this.computeModelFingerprint(entry.model)
      currentFingerprints.set(tableName, fp)

      if (stored.get(tableName) === fp) {
        // Schema unchanged for this table — skip DDL
        this.tablesCreated.add(tableName)
      } else {
        modelsNeedingDDL.push(entry)
      }
    }

    // Save fingerprints for unchanged tables (confirms they're in DB)
    if (modelsNeedingDDL.length === 0) {
      logger.info(`⚡ All ${newModels.length} table schemas unchanged — skipping DDL sync`)
      // Ensure fingerprints are persisted (in case they were lost)
      await this.saveFingerprints(currentFingerprints)
      return
    }

    const unchangedCount = newModels.length - modelsNeedingDDL.length
    if (unchangedCount > 0) {
      logger.info(`⚡ ${unchangedCount} tables unchanged, ${modelsNeedingDDL.length} need DDL sync`)
    }
    logger.info(`🚀 Starting DDL sync for ${modelsNeedingDDL.length} tables: ${modelsNeedingDDL.map(m => m.model.getTableName()).join(', ')}`)

    // Sort ALL models (including already-created) for dependency resolution
    const sortedModels = this.topologicalSort(queue)
    const needsDDL = new Set(modelsNeedingDDL.map(m => m.model.getTableName()))

    // Create tables in dependency order but only for changed ones
    for (const { model } of sortedModels) {
      if (!needsDDL.has(model.getTableName())) continue
      try {
        await this.createTableWithoutConstraints(model)
      } catch (err: any) {
        logger.error(`DDL failed for ${model.getTableName()}: ${err.message}`)
        // Remove from needsDDL so we don't try FK constraints for a failed table
        needsDDL.delete(model.getTableName())
        // Remove from fingerprints so it retries next boot
        currentFingerprints.delete(model.getTableName())
      }
    }

    // Add foreign key constraints for changed tables
    for (const { model } of sortedModels) {
      if (!needsDDL.has(model.getTableName())) continue
      await this.addForeignKeyConstraints(model)
    }

    // Save fingerprints for all successfully processed tables
    await this.saveFingerprints(currentFingerprints)

    logger.info(`✅ DDL sync complete for ${needsDDL.size} tables`)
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
      } else {
        // Build and execute CREATE TABLE (without foreign key constraints)
        const sql = SchemaBuilder.buildCreateTableSQL(tableName, schema, options, false)

        if (this.debug) {
          logger.debug(`SQL for ${tableName}:\n${sql}`)
        }

        await db.execute(sql)

        // Safety net: if CREATE TABLE IF NOT EXISTS was a no-op (stale table),
        // ensure schema columns are synced before creating indexes
        await this.ensureTimestampColumns(tableName, options)
        await this.ensureSchemaColumns(tableName, schema, modelClass)
      }

      // Always ensure indexes and triggers (idempotent via IF NOT EXISTS)
      if (options.indexes) {
        for (const index of options.indexes) {
          await this.createIndex(tableName, index)
        }
      }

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

  /**
   * Drop a single table with CASCADE (removes dependent FKs).
   */
  static async dropTable(tableName: string): Promise<void> {
    try {
      await db.execute(`DROP TABLE IF EXISTS "${tableName}" CASCADE`)
      this.tablesCreated.delete(tableName)
      logger.info(`Dropped table: ${tableName}`)
    } catch (error: any) {
      logger.error(`Failed to drop table ${tableName}: ${error.message}`)
      throw error
    }
  }

  /**
   * Drop multiple tables for a module. Uses reverse order to handle FK dependencies.
   */
  static async dropTablesForModule(tableNames: string[]): Promise<void> {
    // Drop in reverse order (children before parents)
    const reversed = [...tableNames].reverse()

    for (const tableName of reversed) {
      const exists = await this.tableExists(tableName)
      if (exists) {
        await this.dropTable(tableName)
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

          // Sync enum values — add any new values that don't exist yet
          try {
            for (const val of definition.enum) {
              await db.execute(`ALTER TYPE ${enumName} ADD VALUE IF NOT EXISTS '${val}'`)
            }
          } catch {
            // IF NOT EXISTS not supported in older PG — ignore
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
        SELECT column_name, data_type, udt_name
        FROM information_schema.columns
        WHERE table_name = $1
      `, [tableName])

      const existingColumns = new Map<string, { data_type: string; udt_name: string }>()
      for (const row of result.rows) {
        existingColumns.set(row.column_name, { data_type: row.data_type, udt_name: row.udt_name })
      }

      const columnsToAdd: string[] = []
      const columnsToAlter: string[] = []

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

        const expectedType = SchemaBuilder.getSQLType(tableName, field, definition)

        if (!existingColumns.has(columnName)) {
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

          let colSql = `ADD COLUMN IF NOT EXISTS ${columnName} ${expectedType}`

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
        } else if (definition.translate && expectedType === 'JSONB') {
          // Auto-migrate translate fields from varchar/text to JSONB
          const col = existingColumns.get(columnName)!
          if (col.udt_name !== 'jsonb') {
            columnsToAlter.push(columnName)
          }
        }
      }

      if (columnsToAdd.length > 0) {
        const alterSql = `ALTER TABLE ${tableName} ${columnsToAdd.join(', ')}`
        await db.execute(alterSql)
        logger.info(`✅ Added ${columnsToAdd.length} new column(s) to ${tableName}`)
      }

      // Migrate translatable columns from varchar/text → JSONB
      for (const col of columnsToAlter) {
        try {
          await db.execute(`
            ALTER TABLE ${tableName}
            ALTER COLUMN ${col} TYPE JSONB
            USING CASE
              WHEN ${col} IS NULL THEN NULL
              WHEN ${col}::text LIKE '{%' THEN ${col}::jsonb
              ELSE jsonb_build_object('en_US', ${col})
            END
          `)
          logger.info(`✅ Migrated ${tableName}.${col} from text → JSONB (translate)`)
        } catch (err: any) {
          logger.warn(`⚠️  Could not migrate ${tableName}.${col} to JSONB: ${err.message}`)
        }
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
