import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class IfNode implements IWorkflowNode {
  type = 'if'
  category = 'logic' as const
  name = 'If'
  description = 'Routes items to true or false branch based on a condition'
  inputs = 1
  outputs = 2  // true, false

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { field, operator, value } = parameters
    const items = input.items

    const trueItems: any[] = []
    const falseItems: any[] = []

    for (const item of items) {
      const fieldValue = item[field]
      const matches = this.evaluate(fieldValue, operator, value)
      if (matches) {
        trueItems.push(item)
      } else {
        falseItems.push(item)
      }
    }

    // Route to the branch that has items (or 'true' if all match, 'false' if none)
    const route = trueItems.length > 0 ? 'true' : 'false'

    return {
      items: route === 'true' ? trueItems : falseItems,
      routeTo: route,
    }
  }

  private evaluate(fieldValue: any, operator: string, value: any): boolean {
    switch (operator) {
      case '=': case '==': case 'equals': return fieldValue == value
      case '!=': case 'not_equals': return fieldValue != value
      case '>': case 'greater': return fieldValue > value
      case '<': case 'less': return fieldValue < value
      case '>=': case 'greater_equal': return fieldValue >= value
      case '<=': case 'less_equal': return fieldValue <= value
      case 'contains': return typeof fieldValue === 'string' && fieldValue.includes(String(value))
      case 'not_contains': return typeof fieldValue === 'string' && !fieldValue.includes(String(value))
      case 'starts_with': return typeof fieldValue === 'string' && fieldValue.startsWith(String(value))
      case 'ends_with': return typeof fieldValue === 'string' && fieldValue.endsWith(String(value))
      case 'is_empty': return fieldValue === null || fieldValue === undefined || fieldValue === ''
      case 'is_not_empty': return fieldValue !== null && fieldValue !== undefined && fieldValue !== ''
      case 'in': return Array.isArray(value) && value.includes(fieldValue)
      case 'not_in': return Array.isArray(value) && !value.includes(fieldValue)
      case 'regex': return typeof fieldValue === 'string' && new RegExp(String(value)).test(fieldValue)
      default: return false
    }
  }
}
