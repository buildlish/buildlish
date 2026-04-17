import { BaseSkill, type AgentContext, type SkillResult, type ActionSpec } from './BaseSkill'

export class ActionSkill extends BaseSkill {
  readonly name = 'generate_actions'
  readonly description = `Generate server-side action definitions for a Buildlish module. Actions are bulk operations or workflow triggers that appear as buttons in the UI. They are seeded into the actions DB table and reference static methods on model classes. Each action has: name (label), code (unique), model (table name), method (static method name on model), multi (supports batch), states (show only in these workflow states), stateField (which field tracks state), icon (Lucide), confirm (confirmation dialog), groups (access control), bindingViewTypes (where to show: form, list).`

  readonly inputSchema = {
    type: 'object',
    properties: {
      actions: {
        type: 'array',
        description: 'Array of action definitions',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Display label (e.g., "Mark as Done")' },
            code: { type: 'string', description: 'Unique code (e.g., "mark_done")' },
            model: { type: 'string', description: 'Table name the action applies to (e.g., "inv_products")' },
            method: { type: 'string', description: 'Static method name on model class (e.g., "actionMarkDone")' },
            multi: { type: 'boolean', description: 'Can operate on multiple selected records', default: true },
            states: { type: 'array', items: { type: 'string' }, description: 'Show only when record is in these states' },
            stateField: { type: 'string', description: 'Field name that contains the workflow state (e.g., "status")' },
            icon: { type: 'string', description: 'Lucide icon name in kebab-case' },
            confirm: { type: 'string', description: 'Confirmation dialog message. If set, user must confirm before execution.' },
            sequence: { type: 'integer', description: 'Display order (lower = first)' },
            groups: { type: 'array', items: { type: 'string' }, description: 'Restrict to these user groups' },
            domain: { type: 'array', description: 'Domain filter — only show action when record matches' },
            bindingViewTypes: { type: 'array', items: { type: 'string' }, description: 'View types where action appears: form, list' },
          },
          required: ['name', 'code', 'model', 'method'],
        },
      },
    },
    required: ['actions'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const actions = input.actions as any[]

    // Validate
    const errors = this.validate(actions, context)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Action validation failed:\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    // Auto-fix defaults
    for (const action of actions) {
      if (!action.type) action.type = 'server'
      if (action.multi === undefined) action.multi = true
      if (!action.sequence) action.sequence = (actions.indexOf(action) + 1) * 10
      if (action.isActive === undefined) action.isActive = true
      if (!action.groups) action.groups = []
      if (!action.bindingViewTypes) action.bindingViewTypes = ['form', 'list']
    }

    const code = this.generateActionCode(actions)
    const specs: ActionSpec[] = actions.map(a => ({
      name: a.name,
      code: a.code,
      model: a.model,
      method: a.method,
      multi: a.multi,
      states: a.states,
      icon: a.icon,
      confirm: a.confirm,
    }))

    return {
      success: true,
      artifacts: [{
        type: 'action',
        name: 'index.ts',
        filePath: 'actions/index.ts',
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        actions: [...context.actions, ...specs],
      },
      message: `Generated ${actions.length} server action(s) for ${[...new Set(actions.map(a => a.model))].join(', ')}.`,
    }
  }

  private validate(actions: any[], context: AgentContext): string[] {
    const errors: string[] = []
    const codes = new Set<string>()

    for (let i = 0; i < actions.length; i++) {
      const a = actions[i]
      if (!a.name) errors.push(`- Action ${i}: missing "name"`)
      if (!a.code) errors.push(`- Action ${i}: missing "code"`)
      if (!a.model) errors.push(`- Action ${i}: missing "model" (table name)`)
      if (!a.method) errors.push(`- Action ${i}: missing "method" (static method name)`)

      if (a.code && codes.has(a.code)) {
        errors.push(`- Duplicate action code "${a.code}"`)
      }
      if (a.code) codes.add(a.code)

      // Check that model exists in context
      if (a.model && context.models.length > 0) {
        const modelExists = context.models.some(m => m.tableName === a.model)
        if (!modelExists) {
          errors.push(`- Action "${a.code}": model "${a.model}" not found in generated models`)
        }
      }

      // Method name should start with 'action'
      if (a.method && !a.method.startsWith('action')) {
        // Auto-fix: don't error, just warn (the AI might use different naming)
      }
    }

    return errors
  }

  private generateActionCode(actions: any[]): string {
    const lines: string[] = []

    lines.push(`/**`)
    lines.push(` * Server actions — seeded into the actions DB table by ModuleLoader.`)
    lines.push(` * These reference static methods on the model classes.`)
    lines.push(` */`)
    lines.push(`export const actions = [`)

    for (const action of actions) {
      lines.push(`  {`)
      lines.push(`    name: '${action.name}',`)
      lines.push(`    code: '${action.code}',`)
      lines.push(`    type: '${action.type || 'server'}',`)
      lines.push(`    model: '${action.model}',`)
      lines.push(`    method: '${action.method}',`)
      if (action.confirm) lines.push(`    confirm: '${action.confirm}',`)
      lines.push(`    multi: ${action.multi ?? true},`)
      if (action.states?.length) {
        lines.push(`    states: [${action.states.map((s: string) => `'${s}'`).join(', ')}],`)
      }
      if (action.stateField) lines.push(`    stateField: '${action.stateField}',`)
      if (action.domain) lines.push(`    domain: ${JSON.stringify(action.domain)},`)
      if (action.icon) lines.push(`    icon: '${action.icon}',`)
      lines.push(`    sequence: ${action.sequence || 10},`)
      lines.push(`    isActive: ${action.isActive ?? true},`)
      lines.push(`    groups: [${(action.groups || []).map((g: string) => `'${g}'`).join(', ')}],`)
      lines.push(`    bindingViewTypes: [${(action.bindingViewTypes || ['form', 'list']).map((v: string) => `'${v}'`).join(', ')}],`)
      lines.push(`  },`)
    }

    lines.push(`]`)
    lines.push('')

    return lines.join('\n')
  }
}
