import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class StopErrorNode implements IWorkflowNode {
  type = 'stop_error'
  category = 'logic' as const
  name = 'Stop and Error'
  description = 'Stops workflow execution and throws a custom error'
  inputs = 1
  outputs = 0

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const message = parameters.message || 'Workflow stopped by Stop and Error node'
    throw new Error(message)
  }
}
