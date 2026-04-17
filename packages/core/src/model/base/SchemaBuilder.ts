import type { FieldDefinition, ModelSchema, ModelOptions } from './types'
import { config as appConfig } from '../../config'

export class SchemaBuilder {
  static getSQLType(tableName: string, field: string, def: FieldDefinition): string {
    // Translatable fields always use JSONB storage regardless of declared type
    if (def.translate) {
      return 'JSONB'
    }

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
        return def.enumName || `${tableName}_${field}_enum`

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

  static buildColumnSQL(field: string, def: FieldDefinition, tableName: string, underscored?: boolean): string {
    const columnName = underscored ? field.replace(/[A-Z]/g, m => `_${m.toLowerCase()}`) : field

    let sql = `${columnName} `

    // Add column type
    sql += this.getSQLType(tableName, field, def)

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

  static buildCreateTableSQL(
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
    if (appConfig.get('TENANT_STRATEGY') === 'row' && options.multiTenant !== false) {
      columns.push('tenant_id UUID NOT NULL')
    }

    // Timestamp-related fields managed by the framework — skip from schema iteration
    const managedTimestampFields = new Set([
      'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
      'created_at', 'updated_at', 'created_by', 'updated_by'
    ])

    // Add schema fields (skip managed timestamp fields — they're added below with correct names)
    for (const [field, definition] of Object.entries(schema)) {
      if (!definition.virtual && !(options.timestamps !== false && managedTimestampFields.has(field))) {
        columns.push(this.buildColumnSQL(field, definition, tableName, options.underscored))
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
}
