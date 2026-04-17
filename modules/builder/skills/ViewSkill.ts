import { BaseSkill, type AgentContext, type SkillResult, type ViewSpec } from './BaseSkill'

export class ViewSkill extends BaseSkill {
  readonly name = 'generate_views'
  readonly description = `Generate Buildlish view definitions (list and/or form) for a model. Views are JS objects seeded into the DB. List views define visible columns, filters, and sort order. Form views define field layout with header groups, tabbed sections, and footer. CRITICAL: FK fields in views MUST use type 'many2one' with relation: 'table_name'. NEVER use type 'uuid' for FK fields in views. Available view field types: string, text, html, integer, decimal, float, money, boolean, date, time, timestamptz, email, phone, url, many2one, enum, jsonb, json, password, color, slug, file, rating, uuid. Widgets: badge, monetary, json, html, color, textarea, boolean, page_builder. Fields can be readonly: true. Fields can have states: { readonly: ['done'], invisible: ['draft'] } for state-dependent behavior.`

  private static readonly VALID_VIEW_TYPES = new Set([
    'string', 'text', 'html', 'integer', 'decimal', 'float', 'money',
    'boolean', 'date', 'time', 'timestamptz',
    'email', 'phone', 'url', 'many2one', 'enum',
    'jsonb', 'json', 'password', 'color', 'slug', 'file', 'rating', 'uuid',
  ])

  private static readonly VALID_WIDGETS = new Set([
    'badge', 'monetary', 'json', 'html', 'color', 'textarea', 'boolean', 'page_builder',
  ])

  readonly inputSchema = {
    type: 'object',
    properties: {
      modelClassName: { type: 'string', description: 'PascalCase model class name (e.g., "Product")' },
      modelTableName: { type: 'string', description: 'Table name for relation references (e.g., "inv_products")' },
      moduleCode: { type: 'string', description: 'Module code (e.g., "inventory")' },
      listView: {
        type: 'object',
        description: 'List view configuration',
        properties: {
          fields: { type: 'object', description: 'Field definitions for list columns. Each key is field name, value has type, string (label), widget?, relation?. FK fields MUST use type: many2one with relation.' },
          filters: { type: 'array', description: 'Filter definitions: {id, name, domain, default?}' },
          orderBy: { type: 'array', items: { type: 'string' }, description: 'Sort fields (prefix - for DESC)' },
        },
      },
      formView: {
        type: 'object',
        description: 'Form view configuration',
        properties: {
          fields: { type: 'object', description: 'All field definitions for the form. FK fields MUST use type: many2one with relation.' },
          layout: {
            type: 'object',
            description: 'Layout with header (top fields), tabs [{name, groups: [{string?, columns?, fields[]}]}], footer',
          },
          header: {
            type: 'object',
            description: 'Optional header with statusBar and smartButtons',
          },
        },
      },
    },
    required: ['modelClassName', 'moduleCode'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { modelClassName, moduleCode } = input
    const viewId = modelClassName.toLowerCase()

    // Auto-fix common issues in both list and form views
    if (input.listView?.fields) {
      this.autoFixViewFields(input.listView.fields, context)
    }
    if (input.formView?.fields) {
      this.autoFixViewFields(input.formView.fields, context)
    }

    // Auto-fix layout references to ensure all layout fields exist in fields definition
    if (input.formView?.layout && input.formView?.fields) {
      this.autoFixLayout(input.formView.layout, input.formView.fields)
    }

    // Validate
    const errors = this.validateInput(input, context)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `View validation failed for "${modelClassName}":\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    const views: ViewSpec[] = []
    const code = this.generateViewCode(input, viewId)

    if (input.listView) {
      views.push({
        id: `${viewId}.list`, name: `${modelClassName}s`, model: modelClassName,
        type: 'list', module: moduleCode, is_default: true,
        definition: input.listView,
      })
    }
    if (input.formView) {
      views.push({
        id: `${viewId}.form`, name: modelClassName, model: modelClassName,
        type: 'form', module: moduleCode, is_default: true,
        definition: input.formView,
      })
    }

    return {
      success: true,
      artifacts: [{
        type: 'view',
        name: `${viewId}.views.ts`,
        filePath: `views/${viewId}.views.ts`,
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        views: [...context.views, ...views],
      },
      message: `Generated ${views.length} view(s) for ${modelClassName}.`,
    }
  }

  // ─── Auto-Fix Pipeline ────────────────────────────────────────

  /**
   * Automatically fix common AI mistakes in view field definitions.
   * This is the most impactful autofixer — prevents the #1 runtime error.
   */
  private autoFixViewFields(fields: Record<string, any>, context: AgentContext): void {
    // Build a lookup of model fields for reference detection
    const modelFieldMap = new Map<string, any>()
    for (const model of context.models) {
      for (const [fieldName, fieldDef] of Object.entries(model.fields || {})) {
        modelFieldMap.set(fieldName, { ...fieldDef as any, _tableName: model.tableName })
      }
    }

    for (const [name, def] of Object.entries(fields)) {
      if (!def || typeof def !== 'object') continue

      // Fix 1: uuid + relation → many2one (most critical fix)
      if (def.type === 'uuid' && def.relation) {
        def.type = 'many2one'
      }

      // Fix 2: Field ends with 'Id' and has no relation — check model schema for FK
      if (name.endsWith('Id') && def.type === 'uuid' && !def.relation) {
        const modelField = modelFieldMap.get(name)
        if (modelField?.reference?.table) {
          def.type = 'many2one'
          def.relation = modelField.reference.table
        }
      }

      // Fix 3: many2one without relation — try to infer from field name
      if (def.type === 'many2one' && !def.relation) {
        const modelField = modelFieldMap.get(name)
        if (modelField?.reference?.table) {
          def.relation = modelField.reference.table
        }
      }

      // Fix 4: Invalid widget — remove it rather than crash
      if (def.widget && !ViewSkill.VALID_WIDGETS.has(def.widget)) {
        delete def.widget
      }

      // Fix 5: Missing 'string' label — generate from field name
      if (!def.string) {
        def.string = name
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, s => s.toUpperCase())
          .replace(/\bId$/, '')
          .trim()
      }

      // Fix 6: Enum field without enum values — try to get from model
      if (def.type === 'enum' && !def.enum) {
        const modelField = modelFieldMap.get(name)
        if (modelField?.enum) {
          def.enum = modelField.enum
        }
      }
    }
  }

  /**
   * Ensure all fields referenced in the layout actually exist in the fields object.
   * If a layout references a field that's not in fields, add a placeholder.
   */
  private autoFixLayout(layout: any, fields: Record<string, any>): void {
    const extractFieldNames = (section: any): string[] => {
      const names: string[] = []
      if (Array.isArray(section)) {
        for (const group of section) {
          if (group.fields) names.push(...group.fields)
          if (group.groups) {
            for (const g of group.groups) {
              if (g.fields) names.push(...g.fields)
            }
          }
        }
      }
      return names
    }

    const allLayoutFields: string[] = []
    if (layout.header) allLayoutFields.push(...extractFieldNames(layout.header))
    if (layout.tabs) {
      for (const tab of layout.tabs) {
        if (tab.groups) {
          for (const group of tab.groups) {
            if (group.fields) allLayoutFields.push(...group.fields)
          }
        }
      }
    }
    if (layout.footer) allLayoutFields.push(...extractFieldNames(layout.footer))

    // Add missing fields with a best-guess type
    for (const fieldName of allLayoutFields) {
      if (!fields[fieldName]) {
        fields[fieldName] = {
          type: 'string',
          string: fieldName
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, s => s.toUpperCase())
            .trim(),
        }
      }
    }
  }

  // ─── Validation ───────────────────────────────────────────────

  private validateInput(input: Record<string, any>, _context: AgentContext): string[] {
    const errors: string[] = []

    if (!input.modelClassName) {
      errors.push('- modelClassName is required')
    }
    if (!input.moduleCode) {
      errors.push('- moduleCode is required')
    }
    if (!input.listView && !input.formView) {
      errors.push('- At least one of listView or formView must be provided')
    }

    // Validate list view fields
    if (input.listView?.fields) {
      for (const [name, def] of Object.entries(input.listView.fields as Record<string, any>)) {
        if (!def || typeof def !== 'object') {
          errors.push(`- List view field "${name}" must be an object`)
          continue
        }
        if (def.type && !ViewSkill.VALID_VIEW_TYPES.has(def.type)) {
          errors.push(`- List view field "${name}" has invalid type "${def.type}"`)
        }
        if (def.type === 'many2one' && !def.relation) {
          errors.push(`- List view many2one field "${name}" is missing "relation" property`)
        }
      }
    }

    // Validate form view fields
    if (input.formView?.fields) {
      for (const [name, def] of Object.entries(input.formView.fields as Record<string, any>)) {
        if (!def || typeof def !== 'object') {
          errors.push(`- Form view field "${name}" must be an object`)
          continue
        }
        if (def.type && !ViewSkill.VALID_VIEW_TYPES.has(def.type)) {
          errors.push(`- Form view field "${name}" has invalid type "${def.type}"`)
        }
        if (def.type === 'many2one' && !def.relation) {
          errors.push(`- Form view many2one field "${name}" is missing "relation" property`)
        }
      }
    }

    return errors
  }

  // ─── Code Generation ──────────────────────────────────────────

  private generateViewCode(input: Record<string, any>, viewId: string): string {
    const { modelClassName, moduleCode } = input
    const varName = `${viewId}Views`
    const lines: string[] = []

    lines.push(`export const ${varName} = [`)

    // List view
    if (input.listView) {
      const lv = input.listView
      lines.push(`  {`)
      lines.push(`    id: '${viewId}.list', name: '${modelClassName}s', model: '${modelClassName}', type: 'list', module: '${moduleCode}', is_default: true,`)
      lines.push(`    definition: {`)
      lines.push(`      id: '${viewId}.list', name: '${modelClassName}s', type: 'list', model: '${modelClassName}',`)

      lines.push(`      fields: {`)
      for (const [name, def] of Object.entries(lv.fields || {})) {
        lines.push(`        ${name}: ${JSON.stringify(def)},`)
      }
      lines.push(`      },`)

      lines.push(`      search: true, create: true, edit: true, delete: true, export: true,`)

      if (lv.filters?.length) {
        lines.push(`      filters: [`)
        for (const f of lv.filters) {
          lines.push(`        ${JSON.stringify(f)},`)
        }
        lines.push(`      ],`)
      }

      lines.push(`      orderBy: ${JSON.stringify(lv.orderBy || ['-createdAt'])}, limit: 20,`)
      lines.push(`    }`)
      lines.push(`  },`)
    }

    // Form view
    if (input.formView) {
      const fv = input.formView
      lines.push(`  {`)
      lines.push(`    id: '${viewId}.form', name: '${modelClassName}', model: '${modelClassName}', type: 'form', module: '${moduleCode}', is_default: true,`)
      lines.push(`    definition: {`)
      lines.push(`      id: '${viewId}.form', name: '${modelClassName}', type: 'form', model: '${modelClassName}', edit: true,`)

      if (fv.header) {
        lines.push(`      header: ${JSON.stringify(fv.header)},`)
      }

      lines.push(`      fields: {`)
      for (const [name, def] of Object.entries(fv.fields || {})) {
        lines.push(`        ${name}: ${JSON.stringify(def)},`)
      }
      lines.push(`      },`)

      if (fv.layout) {
        lines.push(`      layout: ${JSON.stringify(fv.layout, null, 8).split('\n').map((l: string, i: number) => i === 0 ? l : '      ' + l).join('\n')},`)
      }

      lines.push(`    }`)
      lines.push(`  },`)
    }

    lines.push(`]`)
    lines.push('')

    return lines.join('\n')
  }
}
