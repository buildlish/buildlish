import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class ScheduleTrigger implements IWorkflowNode {
  type = 'schedule_trigger'
  category = 'trigger' as const
  name = 'Schedule Trigger'
  description = 'Triggers the workflow on a cron schedule'
  inputs = 0
  outputs = 1

  async execute(input: NodeInput): Promise<NodeOutput> {
    return { items: [{ timestamp: new Date().toISOString(), ...input.items[0] }] }
  }
}
