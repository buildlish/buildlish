import { BaseSkill, type AgentContext, type SkillResult, type ModelSpec } from './BaseSkill'

export class ModelSkill extends BaseSkill {
  readonly name = 'generate_model'
  readonly description = `Generate a Buildlish model (database table + TypeScript class). The model uses @Model decorator, extends BaseModel, and has a static schema with field definitions. Field types: string, text, html, integer, decimal, float, money, boolean, date, time, timestamptz, email, phone, url, uuid, enum, jsonb, json, password, color, slug, file, rating. For foreign keys, use type 'uuid' with reference: { table: 'table_name', field: 'id', onDelete: 'SET NULL' }. For enums, use type 'enum' with enumName and enum array — MUST include default value. Supports workflow: { field, states, transitions } and actions for server-side methods.`

  readonly inputSchema = {
    type: 'object',
    properties: {
      className: { type: 'string', description: 'PascalCase class name (e.g., "Product", "StockMove")' },
      tableName: { type: 'string', description: 'snake_case plural table name PREFIXED with module code (e.g., "inv_products", "inv_stock_moves")' },
      description: { type: 'string', description: 'Brief description of what this model represents' },
      fields: {
        type: 'object',
        description: 'Field definitions. Each key is camelCase field name, value is field definition object with type, required, length, enum, reference, default, etc. IMPORTANT: enum fields MUST have default, boolean fields MUST have default.',
        additionalProperties: { type: 'object' },
      },
      relations: {
        type: 'object',
        description: 'Optional relation definitions for ORM navigation',
        additionalProperties: { type: 'object' },
      },
      indexes: {
        type: 'array',
        description: 'Optional index definitions',
        items: { type: 'object', properties: { columns: { type: 'array', items: { type: 'string' } } } },
      },
      workflow: {
        type: 'object',
        description: 'Optional workflow definition with field, states, transitions',
      },
      actions: {
        type: 'object',
        description: 'Optional server actions. Each key is method name, value has string (label), multi?, confirm?, states?, icon?, groups?',
      },
      timestamps: { type: 'boolean', description: 'Add createdAt/updatedAt fields', default: true },
      softDelete: { type: 'boolean', description: 'Add deletedAt for soft delete', default: false },
      audit: { type: 'boolean', description: 'Enable audit logging', default: true },
    },
    required: ['className', 'tableName', 'fields'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    // Normalize fields: if AI sent an array, convert to keyed object
    input.fields = this.normalizeFields(input.fields)

    // Auto-fix common issues before validation
    this.autoFixFields(input)

    // Validate input
    const validationErrors = this.validateInput(input, context)
    if (validationErrors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Model validation failed for "${input.className}":\n${validationErrors.join('\n')}\nPlease fix and try again.`,
      }
    }

    const spec: ModelSpec = {
      className: input.className,
      tableName: input.tableName,
      fields: input.fields,
      relations: input.relations,
      indexes: input.indexes,
      workflow: input.workflow,
    }

    const code = this.generateModelCode(input)

    return {
      success: true,
      artifacts: [{
        type: 'model',
        name: `${input.className}.model.ts`,
        filePath: `models/${input.className}.model.ts`,
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        models: [...context.models, spec],
      },
      message: `Generated model ${input.className} (table: ${input.tableName}) with ${Object.keys(input.fields).length} fields.`,
    }
  }

  // ─── Auto-Fix Pipeline ────────────────────────────────────────

  /**
   * Automatically fix common AI mistakes before validation.
   * Inspired by v0.dev's post-generation autofixer pattern.
   */
  private autoFixFields(input: Record<string, any>): void {
    const fields = input.fields as Record<string, any>

    for (const [name, def] of Object.entries(fields)) {
      if (!def || typeof def !== 'object') continue

      // Fix 1: Enum fields without defaults — add first enum value as default
      if (def.type === 'enum' && def.enum?.length && def.default === undefined) {
        def.default = def.enum[0]
      }

      // Fix 2: Boolean fields without defaults — default to false
      if (def.type === 'boolean' && def.default === undefined) {
        def.default = false
      }

      // Fix 3: Required enum/boolean without defaults — add them
      if (def.required && def.type === 'enum' && def.default === undefined && def.enum?.length) {
        def.default = def.enum[0]
      }

      // Fix 4: Enum field missing enumName — generate from table + field name
      if (def.type === 'enum' && !def.enumName && input.tableName) {
        def.enumName = `${input.tableName}_${name}_enum`
      }

      // Fix 5: FK field with 'many2one' type in model — should be 'uuid' with reference
      if (def.type === 'many2one' && def.relation) {
        def.type = 'uuid'
        def.reference = { table: def.relation, field: 'id', onDelete: def.onDelete || 'SET NULL' }
        delete def.relation
        delete def.string
      }

      // Fix 6: Reference missing 'field' — default to 'id'
      if (def.reference && !def.reference.field) {
        def.reference.field = 'id'
      }

      // Fix 7: Reference missing 'onDelete' — default to 'SET NULL'
      if (def.reference && !def.reference.onDelete) {
        def.reference.onDelete = 'SET NULL'
      }
    }

    // Fix 8: Table name not prefixed — check if it matches a reserved name
    if (input.tableName && ModelSkill.RESERVED_TABLE_NAMES.has(input.tableName)) {
      // Can't auto-fix without knowing the module code, validation will catch this
    }
  }

  // ─── Validation ─────────────────────────────────────────────

  private static readonly VALID_TYPES = new Set([
    'string', 'text', 'html', 'integer', 'decimal', 'float', 'money',
    'boolean', 'date', 'time', 'timestamptz',
    'email', 'phone', 'url', 'uuid',
    'enum', 'jsonb', 'json', 'password',
    'color', 'slug', 'file', 'rating',
  ])

  private static readonly FIELD_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/

  private static readonly RESERVED_TABLE_NAMES = new Set([
    'users', 'companies', 'departments', 'branches', 'settings', 'views', 'menus',
    'actions', 'permissions', 'roles', 'groups', 'sessions', 'events', 'guests',
    'items', 'orders', 'products', 'categories', 'tags', 'comments', 'messages',
    'notifications', 'activities', 'currencies', 'languages', 'countries',
    'sequences', 'record_rules', 'attachments', 'reports', 'templates',
    'apps', 'modules', 'logs', 'files', 'tokens', 'keys',
  ])

  private static readonly RESERVED_FIELD_NAMES = new Set([
    'tableName', 'schema', 'register', 'create', 'update', 'delete',
    'findById', 'findAll', 'findOne', 'count', 'getTableName', 'getSchema',
    'constructor', 'prototype', 'toString', 'valueOf',
  ])

  private validateInput(input: Record<string, any>, context: AgentContext): string[] {
    const errors: string[] = []

    // Class name validation
    if (!input.className || typeof input.className !== 'string') {
      errors.push('- className is required and must be a string')
    } else if (!/^[A-Z][a-zA-Z0-9]*$/.test(input.className)) {
      errors.push(`- className "${input.className}" must be PascalCase starting with uppercase letter`)
    }

    // Table name validation
    if (!input.tableName || typeof input.tableName !== 'string') {
      errors.push('- tableName is required and must be a string')
    } else {
      if (ModelSkill.RESERVED_TABLE_NAMES.has(input.tableName)) {
        errors.push(`- Table name "${input.tableName}" is reserved/too generic. Prefix with module code (e.g., "mymod_${input.tableName}")`)
      }
      if (!/^[a-z][a-z0-9_]*$/.test(input.tableName)) {
        errors.push(`- Table name "${input.tableName}" must be snake_case lowercase`)
      }
      // Warn if table name doesn't appear to be prefixed (no underscore)
      if (input.tableName && !input.tableName.includes('_') && context.projectCode) {
        errors.push(`- Table name "${input.tableName}" should be prefixed with module code: "${context.projectCode}_${input.tableName}"`)
      }
    }

    // Fields validation
    if (!input.fields || typeof input.fields !== 'object' || Array.isArray(input.fields)) {
      errors.push('- fields must be an object { fieldName: { type, ... } }, not an array')
      return errors
    }

    const fieldEntries = Object.entries(input.fields as Record<string, any>)
    if (fieldEntries.length === 0) {
      errors.push('- fields object is empty — at least one field is required')
    }

    const enumNames = new Set<string>()

    for (const [name, def] of fieldEntries) {
      if (!ModelSkill.FIELD_NAME_RE.test(name)) {
        errors.push(`- Invalid field name "${name}": must start with a letter/underscore, alphanumeric only`)
      }
      if (ModelSkill.RESERVED_FIELD_NAMES.has(name)) {
        errors.push(`- Field name "${name}" is reserved (conflicts with BaseModel). Use a different name.`)
      }
      if (!def || typeof def !== 'object') {
        errors.push(`- Field "${name}" definition must be an object`)
        continue
      }
      if (!def.type || !ModelSkill.VALID_TYPES.has(def.type)) {
        errors.push(`- Field "${name}" has invalid type "${def.type}". Valid: ${[...ModelSkill.VALID_TYPES].join(', ')}`)
      }
      if (def.type === 'enum') {
        if (!def.enum || !Array.isArray(def.enum) || !def.enum.length) {
          errors.push(`- Enum field "${name}" needs a non-empty "enum" array`)
        }
        if (!def.enumName) {
          errors.push(`- Enum field "${name}" needs an "enumName" (should be globally unique, e.g., "${input.tableName}_${name}_enum")`)
        } else if (enumNames.has(def.enumName)) {
          errors.push(`- Duplicate enumName "${def.enumName}" used by multiple fields`)
        } else {
          enumNames.add(def.enumName)
        }
        if (def.default === undefined) {
          errors.push(`- Enum field "${name}" MUST have a default value (e.g., default: '${def.enum?.[0] || 'value'}')`)
        }
      }
      if (def.type === 'boolean' && def.default === undefined) {
        errors.push(`- Boolean field "${name}" MUST have a default value (default: false or default: true)`)
      }
      // Check FK references point to valid tables
      if (def.type === 'uuid' && def.reference) {
        if (!def.reference.table) {
          errors.push(`- FK field "${name}" reference is missing "table" property`)
        }
      }
    }

    // Workflow validation
    if (input.workflow) {
      const wf = input.workflow
      if (!wf.field) {
        errors.push('- Workflow missing "field" (the enum field that tracks state)')
      } else if (!input.fields[wf.field]) {
        errors.push(`- Workflow field "${wf.field}" does not exist in fields`)
      }
      if (!wf.states || Object.keys(wf.states).length === 0) {
        errors.push('- Workflow missing "states" object')
      }
      if (!wf.transitions || !Array.isArray(wf.transitions) || wf.transitions.length === 0) {
        errors.push('- Workflow missing "transitions" array')
      }
      // Verify workflow states match enum values
      if (wf.field && input.fields[wf.field]?.enum && wf.states) {
        const enumVals = new Set(input.fields[wf.field].enum)
        for (const state of Object.keys(wf.states)) {
          if (!enumVals.has(state)) {
            errors.push(`- Workflow state "${state}" is not in the "${wf.field}" enum values`)
          }
        }
      }
    }

    return errors
  }

  private normalizeFields(fields: any): Record<string, any> {
    // If fields is an array of { name, type, ... }, convert to keyed object
    if (Array.isArray(fields)) {
      const result: Record<string, any> = {}
      for (const item of fields) {
        if (item && typeof item === 'object' && item.name && item.type) {
          const { name, ...def } = item
          result[name] = def
        }
      }
      return Object.keys(result).length > 0 ? result : {}
    }

    // If it's an object, strip any numeric keys (corruption artifact)
    if (fields && typeof fields === 'object') {
      const cleaned: Record<string, any> = {}
      for (const [key, val] of Object.entries(fields)) {
        if (/^\d+$/.test(key)) continue
        cleaned[key] = val
      }
      return Object.keys(cleaned).length > 0 ? cleaned : fields
    }

    return fields || {}
  }

  private generateModelCode(input: Record<string, any>): string {
    const { className, tableName, fields, relations, indexes, workflow, actions } = input
    const timestamps = input.timestamps !== false
    const softDelete = input.softDelete || false
    const audit = input.audit !== false

    const lines: string[] = []

    // Imports
    lines.push(`import { BaseModel, Model } from '@buildlish/core'`)
    if (workflow) {
      lines.push(`import type { WorkflowDefinition } from '@buildlish/core'`)
    }
    lines.push('')

    // Decorator — acl: false because generated modules have no permission records
    lines.push(`@Model({`)
    lines.push(`  tableName: '${tableName}',`)
    lines.push(`  timestamps: ${timestamps},`)
    lines.push(`  softDelete: ${softDelete},`)
    lines.push(`  audit: ${audit},`)
    lines.push(`  acl: false,`)
    lines.push(`  multiTenant: false`)
    lines.push(`})`)

    // Class
    lines.push(`export class ${className} extends BaseModel {`)

    // Schema
    lines.push(`  static schema = {`)
    lines.push(`    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },`)
    lines.push('')

    // User fields
    for (const [name, def] of Object.entries(fields as Record<string, any>)) {
      if (name === 'id') continue
      lines.push(`    ${name}: ${this.formatFieldDef(def)},`)
    }

    // Timestamp fields
    if (timestamps) {
      lines.push('')
      lines.push(`    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },`)
      lines.push(`    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },`)
    }
    if (softDelete) {
      lines.push(`    deletedAt: { type: 'timestamptz' },`)
    }
    if (timestamps) {
      lines.push(`    createdBy: { type: 'uuid' },`)
      lines.push(`    updatedBy: { type: 'uuid' },`)
    }

    lines.push(`  }`)

    // Indexes
    if (indexes?.length) {
      lines.push('')
      lines.push(`  static indexes = [`)
      for (const idx of indexes) {
        lines.push(`    { columns: [${idx.columns.map((c: string) => `'${c}'`).join(', ')}] },`)
      }
      lines.push(`  ]`)
    }

    // Relations
    if (relations && Object.keys(relations).length > 0) {
      lines.push('')
      lines.push(`  static relations = {`)
      for (const [name, rel] of Object.entries(relations as Record<string, any>)) {
        lines.push(`    ${name}: { type: '${rel.type}', model: '${rel.model}', foreignKey: '${rel.foreignKey}' },`)
      }
      lines.push(`  }`)
    }

    // Workflow
    if (workflow) {
      lines.push('')
      lines.push(`  static workflow: WorkflowDefinition = ${JSON.stringify(workflow, null, 4).split('\n').map((l, i) => i === 0 ? l : '  ' + l).join('\n')}`)
    }

    // Actions
    if (actions && Object.keys(actions).length > 0) {
      lines.push('')
      lines.push(`  static actions = ${JSON.stringify(actions, null, 4).split('\n').map((l, i) => i === 0 ? l : '  ' + l).join('\n')}`)
    }

    lines.push(`}`)
    lines.push('')

    return lines.join('\n')
  }

  private formatFieldDef(def: Record<string, any>): string {
    const parts: string[] = []
    parts.push(`type: '${def.type}'`)

    if (def.primary) parts.push(`primary: true`)
    if (def.required) parts.push(`required: true`)
    if (def.unique) parts.push(`unique: true`)
    if (def.length) parts.push(`length: ${def.length}`)
    if (def.default !== undefined) {
      parts.push(`default: ${typeof def.default === 'string' ? `'${def.default}'` : def.default}`)
    }
    if (def.precision) parts.push(`precision: ${def.precision}`)
    if (def.scale !== undefined) parts.push(`scale: ${def.scale}`)
    if (def.max !== undefined) parts.push(`max: ${def.max}`)
    if (def.enumName) parts.push(`enumName: '${def.enumName}'`)
    if (def.enum) parts.push(`enum: [${def.enum.map((e: string) => `'${e}'`).join(', ')}]`)
    if (def.reference) {
      parts.push(`reference: { table: '${def.reference.table}', field: '${def.reference.field || 'id'}', onDelete: '${def.reference.onDelete || 'SET NULL'}' }`)
    }
    if (def.translate) parts.push(`translate: true`)
    if (def.compute) parts.push(`compute: '${def.compute}'`)
    if (def.depends) parts.push(`depends: [${def.depends.map((d: string) => `'${d}'`).join(', ')}]`)
    if (def.virtual) parts.push(`virtual: true`)

    return `{ ${parts.join(', ')} }`
  }
}
