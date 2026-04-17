import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class WebhookTrigger implements IWorkflowNode {
  type = 'webhook_trigger'
  category = 'trigger' as const
  name = 'Webhook Trigger'
  description = 'Triggers the workflow when an HTTP webhook is received'
  inputs = 0
  outputs = 1

  async execute(input: NodeInput): Promise<NodeOutput> {
    return { items: input.items, metadata: { source: 'webhook' } }
  }
}
