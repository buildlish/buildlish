/**
 * Minimal subset of the OpenAPI 3.0 type system. Just what the
 * Buildlish generator emits — we don't validate inbound specs.
 *
 * Why no `openapi-types` dep: bringing one in pulls a multi-MB tree
 * of `@types/json-schema` + assorted ESM/CJS issues that the strict
 * core build hates. The generator only writes a fixed subset, so a
 * tiny hand-written shape is cheaper and more legible.
 */

export interface OpenAPIDocument {
  openapi: '3.0.3'
  info: {
    title: string
    version: string
    description?: string
    contact?: { name?: string; email?: string; url?: string }
    license?: { name: string; url?: string }
  }
  servers?: Array<{ url: string; description?: string }>
  tags?: Array<{ name: string; description?: string }>
  paths: Record<string, PathItem>
  components: {
    schemas: Record<string, SchemaObject>
    securitySchemes?: Record<string, SecurityScheme>
    responses?: Record<string, ResponseObject>
    parameters?: Record<string, ParameterObject>
  }
  security?: Array<Record<string, string[]>>
}

export interface PathItem {
  get?: Operation
  post?: Operation
  put?: Operation
  patch?: Operation
  delete?: Operation
  parameters?: ParameterObject[]
}

export interface Operation {
  tags?: string[]
  summary?: string
  description?: string
  operationId?: string
  parameters?: ParameterObject[]
  requestBody?: RequestBody
  responses: Record<string, ResponseObject>
  security?: Array<Record<string, string[]>>
  deprecated?: boolean
}

export interface ParameterObject {
  name: string
  in: 'query' | 'header' | 'path' | 'cookie'
  description?: string
  required?: boolean
  schema?: SchemaObject
  example?: any
}

export interface RequestBody {
  description?: string
  required?: boolean
  content: Record<string, MediaType>
}

export interface ResponseObject {
  description: string
  content?: Record<string, MediaType>
  headers?: Record<string, { schema: SchemaObject; description?: string }>
}

export interface MediaType {
  schema?: SchemaObject
  example?: any
  examples?: Record<string, { value: any; summary?: string }>
}

export interface SchemaObject {
  $ref?: string
  type?: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object' | 'null'
  format?: string
  description?: string
  example?: any
  nullable?: boolean
  enum?: any[]
  default?: any
  // string
  minLength?: number
  maxLength?: number
  pattern?: string
  // number
  minimum?: number
  maximum?: number
  multipleOf?: number
  // object
  properties?: Record<string, SchemaObject>
  required?: string[]
  additionalProperties?: boolean | SchemaObject
  // array
  items?: SchemaObject
  minItems?: number
  maxItems?: number
  // composition
  allOf?: SchemaObject[]
  oneOf?: SchemaObject[]
  anyOf?: SchemaObject[]
  // x-* extensions are allowed by the spec; we use them for Buildlish-
  // specific metadata (computed flag, ai metadata, etc.).
  [k: `x-${string}`]: any
}

export interface SecurityScheme {
  type: 'http' | 'apiKey' | 'oauth2' | 'openIdConnect'
  description?: string
  scheme?: string
  bearerFormat?: string
  in?: 'query' | 'header' | 'cookie'
  name?: string
}
