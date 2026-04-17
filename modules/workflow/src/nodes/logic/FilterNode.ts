import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class FilterNode implements IWorkflowNode {
  type = 'filter'
  category = 'logic' as const
  name = 'Filter'
  description = 'Keeps or removes items based on conditions'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { field, operator, value } = parameters

    const filtered = input.items.filter(item => {
      const fieldValue = item[field]
      switch (operator) {
        case '=': return fieldValue == value
        case '!=': return fieldValue != value
        case '>': return fieldValue > value
        case '<': return fieldValue < value
        case 'contains': return typeof fieldValue === 'string' && fieldValue.includes(String(value))
        case 'is_empty': return !fieldValue
        case 'is_not_empty': return !!fieldValue
        default: return true
      }
    })

    return { items: filtered }
  }
}
