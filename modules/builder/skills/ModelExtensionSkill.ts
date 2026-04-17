import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

/**
 * ModelExtensionSkill — Generate code that extends models from other modules.
 *
 * Uses ModelRegistry.extend() to add fields, hooks, onchange handlers,
 * and method overrides to models owned by parent modules (e.g., CRM adds
 * salesPersonId to Company from base).
 *
 * This is the model-layer counterpart to ViewExtensionSkill.
 */
export class ModelExtensionSkill extends BaseSkill {
  readonly name = 'generate_model_extension'
  readonly description = `Extend a model owned by another module — add fields, hooks, onchange handlers, and method overrides without modifying the parent module's code.

This is the Buildlish equivalent of Odoo's _inherit without _name. Use it when your module needs to add data columns or business logic to an existing model.

Examples:
- CRM adds "salesPersonId" and "leadSource" fields to Company (from base)
- Sales adds "afterCreate" hook on Company to auto-create a sales pipeline
- HR adds "onchange" on departmentId to auto-fill manager

The generated code calls ModelRegistry.extend() during module initialization, which:
1. Merges new fields into the model schema (DDL auto-adds DB columns)
2. Appends hooks to the model's lifecycle pipeline
3. Adds onchange handlers
4. Wraps static methods for overrides (super-call pattern)`

  readonly inputSchema = {
    type: 'object',
    properties: {
      moduleCode: { type: 'string', description: 'Code of the extending module (e.g., "crm")' },
      targetTable: { type: 'string', description: 'Table name of the model to extend (e.g., "companies")' },
      targetClass: { type: 'string', description: 'PascalCase class name (e.g., "Company") — for display only' },
      fields: {
        type: 'object',
        description: 'New fields to add to the model schema. Same format as generate_model fields. Keys are field names, values are FieldDefinition objects. Existing fields are never overwritten.',
      },
      hooks: {
        type: 'object',
        description: 'Lifecycle hooks to add: { beforeCreate?, afterCreate?, beforeUpdate?, afterUpdate?, beforeDelete?, afterDelete? }. Each is an inline function body string.',
        properties: {
          beforeCreate: { type: 'string', description: 'Hook body: receives (data), must return data' },
          afterCreate: { type: 'string', description: 'Hook body: receives (record, data)' },
          beforeUpdate: { type: 'string', description: 'Hook body: receives (id, data, existing), must return data' },
          afterUpdate: { type: 'string', description: 'Hook body: receives (record, oldRecord, data)' },
          beforeDelete: { type: 'string', description: 'Hook body: receives (id, existing)' },
          afterDelete: { type: 'string', description: 'Hook body: receives (id, existing)' },
        },
      },
      onchange: {
        type: 'object',
        description: 'Onchange handlers: { watchedFieldName: { method: "methodName", body: "handler code" } }. Body receives (record, changes) and returns { fieldName: newValue }.',
      },
      overrides: {
        type: 'object',
        description: 'Method overrides: { methodName: "override body" }. Body receives (original, ...args). Call original(...args) for super behavior.',
      },
    },
    required: ['moduleCode', 'targetTable', 'targetClass'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { moduleCode, targetTable, targetClass } = input

    const errors = this.validate(input, context)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Model extension validation failed:\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    const code = this.generateExtensionCode(moduleCode, targetTable, targetClass, input)
    const fileName = `${targetClass}Extension`
    const filePath = `models/${fileName}.ts`

    return {
      success: true,
      artifacts: [{
        type: 'model_extension',
        name: `${fileName}.ts`,
        filePath,
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        modelExtensions: [
          ...(context.modelExtensions || []),
          {
            module: moduleCode,
            targetTable,
            targetClass,
            fileName,
            fields: input.fields ? Object.keys(input.fields) : [],
            hooks: input.hooks ? Object.keys(input.hooks) : [],
          },
        ],
      },
      message: `Generated model extension: ${moduleCode} extends ${targetClass} (${targetTable}) → ${filePath}.`,
    }
  }

  private validate(input: Record<string, any>, context: AgentContext): string[] {
    const errors: string[] = []

    if (!input.moduleCode) errors.push('- moduleCode is required')
    if (!input.targetTable) errors.push('- targetTable is required (e.g., "companies")')
    if (!input.targetClass) errors.push('- targetClass is required (e.g., "Company")')

    // Must have at least one extension type
    const hasFields = input.fields && Object.keys(input.fields).length > 0
    const hasHooks = input.hooks && Object.keys(input.hooks).length > 0
    const hasOnchange = input.onchange && Object.keys(input.onchange).length > 0
    const hasOverrides = input.overrides && Object.keys(input.overrides).length > 0

    if (!hasFields && !hasHooks && !hasOnchange && !hasOverrides) {
      errors.push('- Must provide at least one of: fields, hooks, onchange, overrides')
    }

    // Validate fields
    if (hasFields) {
      for (const [name, def] of Object.entries(input.fields)) {
        if (!def || typeof def !== 'object') {
          errors.push(`- Field "${name}": must be an object with at least { type }`)
          continue
        }
        if (!(def as any).type) {
          errors.push(`- Field "${name}": missing "type"`)
        }
        // Check reserved names
        const reserved = new Set(['tableName', 'schema', 'register', 'create', 'update', 'delete', 'findById', 'findAll', 'findOne'])
        if (reserved.has(name)) {
          errors.push(`- Field "${name}" is a reserved name`)
        }
      }
    }

    // Validate hooks
    if (hasHooks) {
      const validHooks = new Set(['beforeCreate', 'afterCreate', 'beforeUpdate', 'afterUpdate', 'beforeDelete', 'afterDelete'])
      for (const hookName of Object.keys(input.hooks)) {
        if (!validHooks.has(hookName)) {
          errors.push(`- Invalid hook "${hookName}". Must be one of: ${Array.from(validHooks).join(', ')}`)
        }
      }
    }

    return errors
  }

  private generateExtensionCode(
    moduleCode: string,
    targetTable: string,
    targetClass: string,
    input: Record<string, any>
  ): string {
    const lines: string[] = []
    const hasFields = input.fields && Object.keys(input.fields).length > 0
    const hasHooks = input.hooks && Object.keys(input.hooks).length > 0
    const hasOnchange = input.onchange && Object.keys(input.onchange).length > 0
    const hasOverrides = input.overrides && Object.keys(input.overrides).length > 0

    // Imports
    lines.push(`import { ModelRegistry } from '@buildlish/core'`)
    lines.push(`import type { ModelExtension } from '@buildlish/core'`)
    lines.push('')

    // Extension object
    lines.push(`/**`)
    lines.push(` * ${moduleCode} module extends ${targetClass} (${targetTable})`)
    if (hasFields) {
      lines.push(` * Added fields: ${Object.keys(input.fields).join(', ')}`)
    }
    if (hasHooks) {
      lines.push(` * Added hooks: ${Object.keys(input.hooks).join(', ')}`)
    }
    lines.push(` */`)

    lines.push(`const extension: ModelExtension = {`)
    lines.push(`  module: '${moduleCode}',`)

    // Fields
    if (hasFields) {
      lines.push('')
      lines.push(`  fields: {`)
      for (const [fieldName, fieldDef] of Object.entries(input.fields)) {
        lines.push(`    ${fieldName}: ${JSON.stringify(fieldDef)},`)
      }
      lines.push(`  },`)
    }

    // Hooks
    if (hasHooks) {
      lines.push('')
      lines.push(`  hooks: {`)
      if (input.hooks.beforeCreate) {
        lines.push(`    beforeCreate: async (data: any) => {`)
        for (const line of input.hooks.beforeCreate.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`      return data`)
        lines.push(`    },`)
      }
      if (input.hooks.afterCreate) {
        lines.push(`    afterCreate: async (record: any, data: any) => {`)
        for (const line of input.hooks.afterCreate.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`    },`)
      }
      if (input.hooks.beforeUpdate) {
        lines.push(`    beforeUpdate: async (id: string, data: any, existing: any) => {`)
        for (const line of input.hooks.beforeUpdate.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`      return data`)
        lines.push(`    },`)
      }
      if (input.hooks.afterUpdate) {
        lines.push(`    afterUpdate: async (record: any, oldRecord: any, data: any) => {`)
        for (const line of input.hooks.afterUpdate.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`    },`)
      }
      if (input.hooks.beforeDelete) {
        lines.push(`    beforeDelete: async (id: string, existing: any) => {`)
        for (const line of input.hooks.beforeDelete.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`    },`)
      }
      if (input.hooks.afterDelete) {
        lines.push(`    afterDelete: async (id: string, existing: any) => {`)
        for (const line of input.hooks.afterDelete.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`    },`)
      }
      lines.push(`  },`)
    }

    // Onchange
    if (hasOnchange) {
      lines.push('')
      lines.push(`  onchange: {`)
      for (const [field, handler] of Object.entries(input.onchange as Record<string, any>)) {
        lines.push(`    ${field}: '${handler.method}',`)
      }
      lines.push(`  },`)
    }

    // Overrides
    if (hasOverrides) {
      lines.push('')
      lines.push(`  overrides: {`)
      for (const [methodName, body] of Object.entries(input.overrides as Record<string, string>)) {
        lines.push(`    ${methodName}: async (original: Function, ...args: any[]) => {`)
        for (const line of body.split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`    },`)
      }
      lines.push(`  },`)
    }

    lines.push(`}`)
    lines.push('')

    // Apply function
    const fnName = `extend${targetClass}`
    lines.push(`export function ${fnName}(): void {`)
    lines.push(`  ModelRegistry.extend('${targetTable}', extension)`)

    // Attach onchange methods to the model class
    if (hasOnchange) {
      lines.push('')
      lines.push(`  // Attach onchange handler methods to the model class`)
      lines.push(`  const model = ModelRegistry.get('${targetTable}')`)
      lines.push(`  if (model) {`)
      for (const [field, handler] of Object.entries(input.onchange as Record<string, any>)) {
        lines.push(`    ;(model as any).${handler.method} = async function(record: any, changes: any) {`)
        for (const line of (handler.body as string).split('\n')) {
          lines.push(`      ${line}`)
        }
        lines.push(`    }`)
      }
      lines.push(`  }`)
    }

    lines.push(`}`)
    lines.push('')

    return lines.join('\n')
  }
}
