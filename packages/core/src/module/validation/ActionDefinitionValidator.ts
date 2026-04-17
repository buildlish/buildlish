import type { ValidationIssue } from './types'
import { ModelResolver } from './ModelResolver'
import { validateDomain } from '../../domain/validators'

const VALID_ACTION_TYPES = new Set(['window', 'url', 'server', 'client', 'report', 'wizard'])

export class ActionDefinitionValidator {
  static validate(actions: any[]): ValidationIssue[] {
    const issues: ValidationIssue[] = []
    const seenCodes = new Set<string>()

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i]
      const idx = `actions[${i}]`

      if (!action.name || typeof action.name !== 'string') {
        issues.push({ severity: 'error', category: 'action', path: `${idx}.name`, message: 'Action is missing required "name"' })
      }

      if (!action.code || typeof action.code !== 'string') {
        issues.push({ severity: 'error', category: 'action', path: `${idx}.code`, message: 'Action is missing required "code"' })
      } else if (seenCodes.has(action.code)) {
        issues.push({ severity: 'error', category: 'action', path: `${idx}.code`, message: `Duplicate action code: "${action.code}"` })
      } else {
        seenCodes.add(action.code)
      }

      const p = action.code ? `actions[${action.code}]` : idx

      // Type
      if (!action.type || !VALID_ACTION_TYPES.has(action.type)) {
        issues.push({ severity: 'error', category: 'action', path: `${p}.type`, message: `Invalid action type: "${action.type}"` })
      }

      // Model
      if (action.model) {
        const resolved = ModelResolver.resolve(action.model)
        if (!resolved) {
          issues.push({ severity: 'error', category: 'action', path: `${p}.model`, message: `Action model "${action.model}" not found in ModelRegistry` })
        } else {
          // Method check (server actions) — warning only, mixins may add methods dynamically
          if (action.type === 'server' && action.method) {
            if (typeof (resolved.modelClass as any)[action.method] !== 'function') {
              issues.push({ severity: 'warning', category: 'action', path: `${p}.method`, message: `Static method "${action.method}" not found on model "${action.model}"` })
            }
          }

          // stateField
          if (action.stateField && !resolved.schema[action.stateField]) {
            issues.push({ severity: 'error', category: 'action', path: `${p}.stateField`, message: `stateField "${action.stateField}" not found in model schema` })
          }

          // states vs enum values
          if (action.states && Array.isArray(action.states) && action.stateField) {
            const stateFieldDef = resolved.schema[action.stateField]
            if (stateFieldDef?.enum && Array.isArray(stateFieldDef.enum)) {
              for (const s of action.states) {
                if (!stateFieldDef.enum.includes(s)) {
                  issues.push({ severity: 'warning', category: 'action', path: `${p}.states`, message: `State "${s}" not in ${action.stateField}'s enum: [${stateFieldDef.enum.join(', ')}]` })
                }
              }
            }
          }

          // Domain
          if (action.domain) {
            try {
              const result = validateDomain(action.domain, resolved.schema, ModelResolver.getSchemaResolver())
              for (const err of result.errors) {
                issues.push({ severity: 'warning', category: 'action', path: `${p}.domain${err.path ? '.' + err.path : ''}`, message: err.message })
              }
            } catch {
              issues.push({ severity: 'warning', category: 'action', path: `${p}.domain`, message: 'Failed to validate domain expression' })
            }
          }
        }
      } else if (action.type === 'server') {
        issues.push({ severity: 'error', category: 'action', path: `${p}.model`, message: 'Server action must specify a "model"' })
      }

      // bindingModel
      if (action.bindingModel) {
        const resolved = ModelResolver.resolve(action.bindingModel)
        if (!resolved) {
          issues.push({ severity: 'warning', category: 'action', path: `${p}.bindingModel`, message: `bindingModel "${action.bindingModel}" not found in ModelRegistry` })
        }
      }
    }

    return issues
  }
}
