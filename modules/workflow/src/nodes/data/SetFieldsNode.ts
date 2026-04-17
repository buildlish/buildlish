import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class SetFieldsNode implements IWorkflowNode {
  type = 'set_fields'
  category = 'data' as const
  name = 'Set Fields'
  description = 'Add, modify, or remove fields on each item'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { fields, mode = 'merge' } = parameters
    // fields: { key: value } pairs to set

    if (!fields) return { items: input.items }

    const items = input.items.map(item => {
      if (mode === 'replace') return { ...fields }
      return { ...item, ...fields }
    })

    return { items }
  }
}
