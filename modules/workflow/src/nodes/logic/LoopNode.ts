import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class LoopNode implements IWorkflowNode {
  type = 'loop'
  category = 'logic' as const
  name = 'Loop Over Items'
  description = 'Processes items in batches. Downstream nodes execute once per batch.'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const batchSize = parameters.batchSize || 1

    // Split items into batches — the executor will handle re-execution of downstream
    // For now, just pass through (the executor handles iteration externally)
    const batches: any[][] = []
    for (let i = 0; i < input.items.length; i += batchSize) {
      batches.push(input.items.slice(i, i + batchSize))
    }

    return {
      items: input.items,
      metadata: { batches, batchSize, totalItems: input.items.length },
    }
  }
}
