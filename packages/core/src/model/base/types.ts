import { z } from 'zod'
import type { Domain } from '../../domain/types'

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

/**
 * AI metadata for a field — makes the field self-describing for AI agents.
 * When an AI reads a model schema, these descriptions help it understand
 * what each field means in business context, not just its data type.
 */
export interface FieldAI {
  /** Human-readable description of what this field represents */
  description?: string
  /** Label shown in context panels (e.g., "Customer" instead of "companyId") */
  contextLabel?: string
  /** Examples of valid values — helps AI generate correct data */
  examples?: string[]
  /** Whether this field should be hidden from AI agents */
  hidden?: boolean
  /** Semantic role: helps AI understand the field's purpose */
  role?: 'identifier' | 'name' | 'description' | 'status' | 'amount' | 'date' | 'category' | 'reference' | 'metric'
}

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
  /** Domain expression to filter related records (for many2one/many2many fields) */
  domain?: Domain
  /** AI metadata — semantic description, examples, and visibility for AI agents */
  ai?: FieldAI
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

/**
 * AI metadata for a model — makes the model self-describing for AI agents.
 * This is what transforms a "system of record" into a "system of context".
 */
export interface ModelAI {
  /** Human-readable description of what this model represents in business terms */
  description?: string
  /** Which module owns this model */
  module?: string
  /** Whether this model should be hidden from AI agents (internal/system tables) */
  hidden?: boolean
  /** CRUD operations that require human approval before AI can execute */
  approvalRequired?: Array<'create' | 'update' | 'delete'>
  /** Per-field AI metadata overrides (alternative to inline ai on FieldDefinition) */
  fields?: Record<string, FieldAI>
  /** The field that best represents this record as a display name */
  nameField?: string
  /** Fields to include when summarizing a record for AI context */
  summaryFields?: string[]
  /** Natural-language prompts specific to this model */
  prompts?: Array<{
    name: string
    description: string
    template: string
  }>
  /** Dynamic context declarations — what context this model can provide to other models */
  contextProviders?: Array<{
    provides: string
    sections: Array<{
      key: string
      label: string
      domain: any[]
      summary?: { count?: boolean; fields?: string[] }
      limit?: number
      priority?: number
      icon?: string
    }>
  }>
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
  /** AI metadata — makes this model AI-first with semantic descriptions and context */
  ai?: ModelAI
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
  /** Full domain expression (AND/OR/NOT, all operators, dot notation, context variables) */
  domain?: Domain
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
