import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class ModelEventTrigger implements IWorkflowNode {
  type = 'model_event_trigger'
  category = 'trigger' as const
  name = 'Model Event Trigger'
  description = 'Triggers when a record is created, updated, or deleted in a model'
  inputs = 0
  outputs = 1

  async execute(input: NodeInput): Promise<NodeOutput> {
    return { items: input.items, metadata: { source: 'model_event' } }
  }
}
