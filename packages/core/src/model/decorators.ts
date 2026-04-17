import { z } from 'zod'
import { BaseModel } from './BaseModel'
import type { FieldDefinition, ModelOptions } from './base/types'

// Class decorator for models
export function Model(options?: ModelOptions) {
  return function <T extends { new(...args: any[]): {} }>(constructor: T) {
    const originalName = constructor.name
    const decorated = class extends constructor {
      static options = options || {}
      static modelName = originalName

      static {
        // Auto-register model when class is defined
        // Mixin schema merging happens inside BaseModel.register()
        BaseModel.register(this as any)
      }
    }
    // Preserve the original class name
    Object.defineProperty(decorated, 'name', { value: originalName })
    return decorated
  }
}

// Property decorators for fields
export function Field(definition: FieldDefinition) {
  return function (target: any, propertyKey: string) {
    if (!target.constructor.schema) {
      target.constructor.schema = {}
    }
    target.constructor.schema[propertyKey] = definition
  }
}

export function StringField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'string', ...options })
}

export function NumberField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'number', ...options })
}

export function BooleanField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'boolean', default: false, ...options })
}

export function DateField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'date', ...options })
}

export function JsonField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'json', ...options })
}

export function UUIDField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'uuid', ...options })
}

export function EmailField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'email', ...options })
}

export function EnumField(enumValues: string[], options?: Partial<FieldDefinition>) {
  return Field({ type: 'enum', enum: enumValues, ...options })
}

export function RelationField(reference: string | FieldDefinition['reference'], options?: Partial<FieldDefinition>) {
  const ref = typeof reference === 'string' ? { table: reference } : reference
  return Field({ type: 'relation', reference: ref, ...options })
}

export function DecimalField(options?: Partial<FieldDefinition>) {
  return Field({ type: 'decimal', ...options })
}

// Index decorator
export function Index(...fields: string[]) {
  return function <T extends { new(...args: any[]): {} }>(constructor: T) {
    if (!constructor.prototype.constructor.options) {
      constructor.prototype.constructor.options = {}
    }
    if (!constructor.prototype.constructor.options.indexes) {
      constructor.prototype.constructor.options.indexes = []
    }
    constructor.prototype.constructor.options.indexes.push(fields)
  }
}

// Validation decorator
export function Validate(schema: z.ZodSchema) {
  return function <T extends { new(...args: any[]): {} }>(constructor: T) {
    constructor.prototype.constructor.validationSchema = schema
  }
}

// Table name decorator
export function Table(name: string) {
  return function <T extends { new(...args: any[]): {} }>(constructor: T) {
    constructor.prototype.constructor.tableName = name
  }
}