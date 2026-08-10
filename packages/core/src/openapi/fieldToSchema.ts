/**
 * Map a Buildlish BaseModel field definition to an OpenAPI 3.0
 * SchemaObject. The mapping is best-effort — every primitive maps
 * cleanly; relations become `{ type: 'string', format: 'uuid' }` with
 * an `x-buildlish-relation` extension pointing at the target table.
 *
 * Translatable fields (`translate: true`) emit an `object` with
 * locale keys instead of a plain string, matching how the row is
 * serialised on read. Computed/virtual fields get marked readOnly via
 * the `x-buildlish-computed` extension because the spec doesn't have
 * a first-class readOnly flag we can ergonomically use here.
 */
import type { SchemaObject } from './types.js'

type FieldDef = Record<string, any>

const PRIMITIVE_TYPE_MAP: Record<string, Partial<SchemaObject>> = {
  string:     { type: 'string' },
  text:       { type: 'string' },
  email:      { type: 'string', format: 'email' },
  url:        { type: 'string', format: 'uri' },
  phone:      { type: 'string', format: 'phone' },
  uuid:       { type: 'string', format: 'uuid' },
  password:   { type: 'string', format: 'password' },
  integer:    { type: 'integer', format: 'int32' },
  bigint:     { type: 'integer', format: 'int64' },
  decimal:    { type: 'number', format: 'double' },
  float:      { type: 'number', format: 'float' },
  boolean:    { type: 'boolean' },
  date:       { type: 'string', format: 'date' },
  datetime:   { type: 'string', format: 'date-time' },
  timestamp:  { type: 'string', format: 'date-time' },
  timestamptz:{ type: 'string', format: 'date-time' },
  time:       { type: 'string', format: 'time' },
  json:       { type: 'object', additionalProperties: true },
  jsonb:      { type: 'object', additionalProperties: true },
}

export function fieldToSchema(fieldName: string, def: FieldDef): SchemaObject {
  const out: SchemaObject = {}
  const type = String(def.type || 'string').toLowerCase()

  // Enum first — `type: enum` is Buildlish-specific; surface as string
  // with `enum` array. `selection` ([value,label][]) only uses the value.
  if (type === 'enum') {
    out.type = 'string'
    if (Array.isArray(def.enum)) out.enum = def.enum
    else if (Array.isArray(def.selection)) {
      out.enum = def.selection.map((s: any) => Array.isArray(s) ? s[0] : s)
    }
  } else if (type === 'many2one' || type === 'belongsTo' || def.relation) {
    out.type = 'string'
    out.format = 'uuid'
    if (def.relation || def.reference?.table) {
      ;(out as any)['x-buildlish-relation'] = def.relation || def.reference?.table
    }
  } else if (type === 'one2many' || type === 'many2many' || type === 'hasMany') {
    out.type = 'array'
    out.items = { type: 'string', format: 'uuid' }
    if (def.relation) {
      ;(out as any)['x-buildlish-relation'] = def.relation
    }
  } else if (PRIMITIVE_TYPE_MAP[type]) {
    Object.assign(out, PRIMITIVE_TYPE_MAP[type])
  } else {
    out.type = 'string'
    ;(out as any)['x-buildlish-unmapped-type'] = type
  }

  // Translatable fields ship as { locale: value } at the wire level.
  // Override whatever we set above with an object shape.
  if (def.translate) {
    return {
      type: 'object',
      additionalProperties: { type: 'string' },
      description: def.description || `${fieldName} (translatable)`,
      'x-buildlish-translatable': true,
    } as SchemaObject
  }

  // Common annotations
  if (def.length && (out.type === 'string')) out.maxLength = def.length
  if (def.required) out.nullable = false
  if (def.default !== undefined && typeof def.default !== 'function') {
    out.default = def.default
  }
  if (def.description) out.description = def.description
  if (def.example !== undefined) out.example = def.example

  // Computed / virtual — these don't accept writes. We don't strip
  // them from request schemas (would need a separate write-schema
  // pass); instead we mark them via extension + description hint.
  if (def.compute || def.virtual) {
    ;(out as any)['x-buildlish-computed'] = true
    out.description = (out.description ? out.description + ' ' : '') + '(computed; read-only)'
  }

  // AI / Studio metadata — pass through for tool generators that
  // want to surface field intent to an LLM.
  if (def.ai) ;(out as any)['x-buildlish-ai'] = def.ai

  return out
}

/**
 * Build the full request/response schema for a model. Returns the
 * shape that goes under `components.schemas[ModelName]`.
 */
export function modelToSchema(modelName: string, schema: Record<string, FieldDef>): SchemaObject {
  const properties: Record<string, SchemaObject> = {}
  const required: string[] = []

  for (const [fieldName, fieldDef] of Object.entries(schema)) {
    properties[fieldName] = fieldToSchema(fieldName, fieldDef)
    if (fieldDef.required && !fieldDef.compute && !fieldDef.virtual) {
      required.push(fieldName)
    }
  }

  return {
    type: 'object',
    description: `Schema for ${modelName}`,
    properties,
    ...(required.length > 0 ? { required } : {}),
  }
}
