import { z } from 'zod'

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
  selection?: [string, string][]
  array?: boolean
  arrayType?: string
  check?: string
  validation?: z.ZodSchema
  compute?: string
  depends?: string[]
  virtual?: boolean
  translate?: boolean
  readGroups?: string[]
  writeGroups?: string[]
}

export interface ModelSchema {
  [key: string]: FieldDefinition
}

export interface ModelMixin {
  schema: ModelSchema
  hooks?: {
    beforeCreate?: (data: any) => Promise<any>
    afterCreate?: (record: any, data: any) => Promise<void>
    beforeUpdate?: (id: string, data: any, existing: any) => Promise<any>
    afterUpdate?: (record: any, oldRecord: any, data: any) => Promise<void>
    beforeDelete?: (id: string, existing: any) => Promise<void>
    afterDelete?: (id: string, existing: any) => Promise<void>
  }
}

export interface ModelOptions {
  tableName?: string
  schema?: string
  timestamps?: boolean
  softDelete?: boolean
  multiTenant?: boolean
  audit?: boolean
  acl?: boolean
  cache?: boolean
  paranoid?: boolean
  underscored?: boolean
  mixins?: ModelMixin[]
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
  cursor?: { after?: string; before?: string; field?: string }
}
