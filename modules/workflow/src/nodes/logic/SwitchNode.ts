import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class SwitchNode implements IWorkflowNode {
  type = 'switch'
  category = 'logic' as const
  name = 'Switch'
  description = 'Routes items to different branches based on a field value (like switch/case)'
  inputs = 1
  outputs = 4  // up to 4 named outputs + fallback

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { field, cases, fallback } = parameters
    // cases: Array<{ value: string, output: string }>

    const item = input.items[0] || {}
    const fieldValue = item[field]

    for (const c of (cases || [])) {
      if (String(fieldValue) === String(c.value)) {
        return { items: input.items, routeTo: c.output || String(c.value) }
      }
    }

    return { items: input.items, routeTo: fallback || 'default' }
  }
}
