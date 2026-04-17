import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

/**
 * ViewExtensionSkill — Generate view extension files that modify views from other modules.
 *
 * Uses the ViewOperation system to add fields, tabs, groups, smart buttons,
 * and filters to views inherited from parent modules (e.g., CRM extends Company form).
 */
export class ViewExtensionSkill extends BaseSkill {
  readonly name = 'generate_view_extension'
  readonly description = `Generate a view extension that modifies an existing view from another module. Extensions use ViewOperation[] to add fields, tabs, groups, smart buttons, or filters to inherited views without modifying the parent. Example: CRM module extends Company form to add "Salesperson" field and a "CRM" tab.

Operations:
- add_field: Add a field to the view definition + optionally to layout (target: { tab, group, position, anchor })
- modify_field: Change properties of an existing field (values: { readonly: true })
- remove_field: Remove a field from view + layout
- add_tab: Add a new tab to form layout (position: before/after, anchor: existing tab name)
- add_group: Add a group to an existing tab
- add_to_group: Add fields to an existing group within a tab
- add_filter: Add a filter to list views
- remove_filter: Remove a filter by ID
- add_smart_button: Add a smart action button to form views (label, icon, model, domain with {fieldName} interpolation)
- set_attribute: Set a top-level view attribute`

  readonly inputSchema = {
    type: 'object',
    properties: {
      moduleCode: { type: 'string', description: 'Code of the extending module (e.g., "crm")' },
      targetModel: { type: 'string', description: 'PascalCase class name of the model being extended (e.g., "Company")' },
      targetViewId: { type: 'string', description: 'ID of the parent view to extend (e.g., "company.form")' },
      targetViewType: { type: 'string', enum: ['form', 'list', 'kanban'], description: 'Type of the parent view' },
      extensionName: { type: 'string', description: 'Human-readable name (e.g., "CRM Company Form Extension")' },
      sequence: { type: 'integer', description: 'Order of application (default: 20). Lower = applied first.', default: 20 },
      operations: {
        type: 'array',
        description: 'Array of ViewOperation objects to apply',
        items: {
          type: 'object',
          properties: {
            op: {
              type: 'string',
              enum: ['add_field', 'modify_field', 'remove_field', 'add_tab', 'add_group', 'add_to_group', 'add_filter', 'remove_filter', 'add_smart_button', 'set_attribute'],
              description: 'Operation type',
            },
            // add_field
            field: { type: 'string', description: 'Field name (for add_field, modify_field, remove_field)' },
            definition: { type: 'object', description: 'Field definition for add_field: { type, string, relation?, ... }' },
            target: {
              type: 'object',
              description: 'Where to insert in layout: { tab, group, position: "before"|"after"|"replace", anchor }',
            },
            // modify_field
            values: { type: 'object', description: 'Properties to merge into existing field (for modify_field)' },
            // add_tab
            tab: { type: 'object', description: 'Tab definition: { name, groups: [{ string?, columns?, fields[] }] }' },
            position: { type: 'string', enum: ['before', 'after', 'replace'], description: 'Position relative to anchor' },
            anchor: { type: 'string', description: 'Existing element name to position relative to' },
            // add_group
            group: { type: 'object', description: 'Group definition: { string?, columns?, fields[] }' },
            // add_to_group
            fields: { type: 'array', items: { type: 'string' }, description: 'Fields to add (for add_to_group)' },
            // add_filter
            filter: { type: 'object', description: 'Filter definition: { id, name, domain, default? }' },
            filterId: { type: 'string', description: 'Filter ID to remove (for remove_filter)' },
            // add_smart_button
            button: { type: 'object', description: 'Smart button: { label, icon, model, domain, viewType?, color? }' },
            // set_attribute
            key: { type: 'string', description: 'Attribute key (for set_attribute)' },
            value: { description: 'Attribute value (for set_attribute)' },
          },
          required: ['op'],
        },
      },
    },
    required: ['moduleCode', 'targetModel', 'targetViewId', 'targetViewType', 'operations'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { moduleCode, targetModel, targetViewId, targetViewType, operations } = input
    const sequence = input.sequence || 20
    const extensionName = input.extensionName || `${moduleCode} ${targetModel} ${targetViewType} Extension`

    const errors = this.validate(input)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `View extension validation failed:\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    const extId = `${moduleCode}.${targetViewId}.ext`
    const modelLower = targetModel.toLowerCase()
    const fileName = `${modelLower}_extensions`
    const code = this.generateExtensionCode(moduleCode, targetModel, targetViewId, targetViewType, extensionName, extId, sequence, operations)

    return {
      success: true,
      artifacts: [{
        type: 'view_extension',
        name: `${fileName}.ts`,
        filePath: `views/${fileName}.ts`,
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        viewExtensions: [
          ...(context.viewExtensions || []),
          { id: extId, inherit_id: targetViewId, module: moduleCode, targetModel, fileName },
        ],
      },
      message: `Generated view extension: ${extId} → inherits ${targetViewId} with ${operations.length} operation(s).`,
    }
  }

  private validate(input: Record<string, any>): string[] {
    const errors: string[] = []

    if (!input.moduleCode) errors.push('- moduleCode is required')
    if (!input.targetModel) errors.push('- targetModel is required (PascalCase)')
    if (!input.targetViewId) errors.push('- targetViewId is required (e.g., "company.form")')
    if (!input.targetViewType || !['form', 'list', 'kanban'].includes(input.targetViewType)) {
      errors.push('- targetViewType must be "form", "list", or "kanban"')
    }
    if (!input.operations || !Array.isArray(input.operations) || input.operations.length === 0) {
      errors.push('- operations must be a non-empty array')
      return errors
    }

    const validOps = new Set([
      'add_field', 'modify_field', 'remove_field',
      'add_tab', 'add_group', 'add_to_group',
      'add_filter', 'remove_filter',
      'add_smart_button', 'set_attribute',
    ])

    for (let i = 0; i < input.operations.length; i++) {
      const op = input.operations[i]
      if (!op.op || !validOps.has(op.op)) {
        errors.push(`- Operation ${i}: invalid op "${op.op}". Must be one of: ${Array.from(validOps).join(', ')}`)
        continue
      }

      switch (op.op) {
        case 'add_field':
          if (!op.field) errors.push(`- Operation ${i} (add_field): missing "field" name`)
          if (!op.definition) errors.push(`- Operation ${i} (add_field): missing "definition" object`)
          break
        case 'modify_field':
          if (!op.field) errors.push(`- Operation ${i} (modify_field): missing "field" name`)
          if (!op.values) errors.push(`- Operation ${i} (modify_field): missing "values" object`)
          break
        case 'remove_field':
          if (!op.field) errors.push(`- Operation ${i} (remove_field): missing "field" name`)
          break
        case 'add_tab':
          if (!op.tab) errors.push(`- Operation ${i} (add_tab): missing "tab" object`)
          else if (!op.tab.name) errors.push(`- Operation ${i} (add_tab): tab missing "name"`)
          break
        case 'add_group':
          if (!op.tab) errors.push(`- Operation ${i} (add_group): missing "tab" (target tab name string)`)
          if (!op.group) errors.push(`- Operation ${i} (add_group): missing "group" object`)
          break
        case 'add_to_group':
          if (!op.tab) errors.push(`- Operation ${i} (add_to_group): missing "tab" name`)
          if (!op.group) errors.push(`- Operation ${i} (add_to_group): missing "group" name`)
          if (!op.fields?.length) errors.push(`- Operation ${i} (add_to_group): missing "fields" array`)
          break
        case 'add_filter':
          if (!op.filter) errors.push(`- Operation ${i} (add_filter): missing "filter" object`)
          else if (!op.filter.id || !op.filter.name) errors.push(`- Operation ${i} (add_filter): filter needs "id" and "name"`)
          break
        case 'remove_filter':
          if (!op.filterId) errors.push(`- Operation ${i} (remove_filter): missing "filterId"`)
          break
        case 'add_smart_button':
          if (!op.button) errors.push(`- Operation ${i} (add_smart_button): missing "button" object`)
          else {
            if (!op.button.label) errors.push(`- Operation ${i} (add_smart_button): button needs "label"`)
            if (!op.button.model) errors.push(`- Operation ${i} (add_smart_button): button needs "model"`)
            if (!op.button.domain) errors.push(`- Operation ${i} (add_smart_button): button needs "domain"`)
          }
          break
        case 'set_attribute':
          if (!op.key) errors.push(`- Operation ${i} (set_attribute): missing "key"`)
          break
      }
    }

    return errors
  }

  private generateExtensionCode(
    moduleCode: string,
    targetModel: string,
    targetViewId: string,
    targetViewType: string,
    extensionName: string,
    extId: string,
    sequence: number,
    operations: any[]
  ): string {
    const lines: string[] = []
    const varName = `${targetModel.toLowerCase()}Extensions`

    lines.push(`import type { ViewOperation } from '@buildlish/core'`)
    lines.push('')
    lines.push(`const operations: ViewOperation[] = [`)

    for (const op of operations) {
      lines.push(`  {`)
      lines.push(`    op: '${op.op}',`)

      switch (op.op) {
        case 'add_field':
          lines.push(`    field: '${op.field}',`)
          lines.push(`    definition: ${JSON.stringify(op.definition)},`)
          if (op.target) {
            lines.push(`    target: ${JSON.stringify(op.target)},`)
          }
          break
        case 'modify_field':
          lines.push(`    field: '${op.field}',`)
          lines.push(`    values: ${JSON.stringify(op.values)},`)
          break
        case 'remove_field':
          lines.push(`    field: '${op.field}',`)
          break
        case 'add_tab':
          lines.push(`    tab: ${JSON.stringify(op.tab)},`)
          if (op.position) lines.push(`    position: '${op.position}',`)
          if (op.anchor) lines.push(`    anchor: '${op.anchor}',`)
          break
        case 'add_group':
          lines.push(`    tab: '${op.tab}',`)
          lines.push(`    group: ${JSON.stringify(op.group)},`)
          if (op.position) lines.push(`    position: '${op.position}',`)
          if (op.anchor) lines.push(`    anchor: '${op.anchor}',`)
          break
        case 'add_to_group':
          lines.push(`    tab: '${op.tab}',`)
          lines.push(`    group: '${op.group}',`)
          lines.push(`    fields: [${op.fields.map((f: string) => `'${f}'`).join(', ')}],`)
          if (op.position) lines.push(`    position: '${op.position}',`)
          if (op.anchor) lines.push(`    anchor: '${op.anchor}',`)
          break
        case 'add_filter':
          lines.push(`    filter: ${JSON.stringify(op.filter)},`)
          break
        case 'remove_filter':
          lines.push(`    filterId: '${op.filterId}',`)
          break
        case 'add_smart_button':
          lines.push(`    button: ${JSON.stringify(op.button)},`)
          break
        case 'set_attribute':
          lines.push(`    key: '${op.key}',`)
          lines.push(`    value: ${JSON.stringify(op.value)},`)
          break
      }

      lines.push(`  },`)
    }

    lines.push(`]`)
    lines.push('')
    lines.push(`export const ${varName} = [`)
    lines.push(`  {`)
    lines.push(`    id: '${extId}',`)
    lines.push(`    name: '${extensionName}',`)
    lines.push(`    model: '${targetModel}',`)
    lines.push(`    type: '${targetViewType}',`)
    lines.push(`    module: '${moduleCode}',`)
    lines.push(`    inherit_id: '${targetViewId}',`)
    lines.push(`    sequence: ${sequence},`)
    lines.push(`    definition: {},`)
    lines.push(`    operations,`)
    lines.push(`  },`)
    lines.push(`]`)
    lines.push('')

    return lines.join('\n')
  }
}
