import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class MergeNode implements IWorkflowNode {
  type = 'merge'
  category = 'logic' as const
  name = 'Merge'
  description = 'Combines data from multiple input branches'
  inputs = 2
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const mode = parameters.mode || 'append'
    // Merge node receives all items from all parent branches combined
    // (the executor already collects from all parent edges)
    return { items: input.items }
  }
}
