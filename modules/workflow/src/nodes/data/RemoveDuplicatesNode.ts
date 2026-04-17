import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class RemoveDuplicatesNode implements IWorkflowNode {
  type = 'remove_duplicates'
  category = 'data' as const
  name = 'Remove Duplicates'
  description = 'Remove duplicate items based on a field value'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { field } = parameters
    if (!field) return { items: input.items }

    const seen = new Set<any>()
    const unique = input.items.filter(item => {
      const val = item[field]
      if (seen.has(val)) return false
      seen.add(val)
      return true
    })

    return { items: unique }
  }
}
