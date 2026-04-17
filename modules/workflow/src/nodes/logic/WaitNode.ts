import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class WaitNode implements IWorkflowNode {
  type = 'wait'
  category = 'logic' as const
  name = 'Wait'
  description = 'Pauses execution for a specified duration or until a condition'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const { waitType, seconds, minutes, hours, resumeAt } = parameters

    if (waitType === 'fixed') {
      const totalMs = ((seconds || 0) + (minutes || 0) * 60 + (hours || 0) * 3600) * 1000

      if (totalMs <= 30_000) {
        // Short wait — just sleep inline
        await new Promise(resolve => setTimeout(resolve, totalMs))
        return { items: input.items }
      }

      // Long wait — persist to DB and let WorkflowScheduler resume
      const { WorkflowExecution } = await import('../../models/WorkflowExecution.model')
      const waitUntil = new Date(Date.now() + totalMs).toISOString()

      await WorkflowExecution.update(context.executionId, {
        status: 'waiting',
        waitingNodeId: 'wait',
        waitUntil,
      })

      // Throw a special error to halt execution (scheduler will resume)
      throw Object.assign(new Error('WORKFLOW_WAITING'), { isWait: true })
    }

    if (waitType === 'until' && resumeAt) {
      const { WorkflowExecution } = await import('../../models/WorkflowExecution.model')
      await WorkflowExecution.update(context.executionId, {
        status: 'waiting',
        waitingNodeId: 'wait',
        waitUntil: resumeAt,
      })
      throw Object.assign(new Error('WORKFLOW_WAITING'), { isWait: true })
    }

    return { items: input.items }
  }
}
