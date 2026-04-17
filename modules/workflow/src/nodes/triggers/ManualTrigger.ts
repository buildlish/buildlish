import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class ManualTrigger implements IWorkflowNode {
  type = 'manual_trigger'
  category = 'trigger' as const
  name = 'Manual Trigger'
  description = 'Starts a workflow when triggered manually or via API'
  inputs = 0
  outputs = 1

  async execute(input: NodeInput): Promise<NodeOutput> {
    return { items: input.items }
  }
}
