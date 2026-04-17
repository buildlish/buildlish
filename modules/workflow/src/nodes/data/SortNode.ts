import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class SortNode implements IWorkflowNode {
  type = 'sort'
  category = 'data' as const
  name = 'Sort'
  description = 'Sort items by a field value'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { field, direction = 'asc' } = parameters
    if (!field) return { items: input.items }

    const sorted = [...input.items].sort((a, b) => {
      const aVal = a[field]
      const bVal = b[field]
      if (aVal === bVal) return 0
      const cmp = aVal < bVal ? -1 : 1
      return direction === 'desc' ? -cmp : cmp
    })

    return { items: sorted }
  }
}
