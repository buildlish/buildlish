import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class QueueJobNode implements IWorkflowNode {
  type = 'queue_job'
  category = 'action' as const
  name = 'Queue Job'
  description = 'Submit an async job to the queue processor'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { name, jobType, payload, queue, priority } = parameters
    if (!name || !jobType) throw new Error('Queue Job requires name and jobType')

    try {
      const { QueueProcessor } = await import('../../../../queue/src/QueueProcessor')
      const job = await QueueProcessor.enqueue({
        name,
        jobType,
        payload: payload || input.items[0],
        queue: queue || 'default',
        priority: priority || 10,
        module: 'workflow',
      })
      return { items: [{ queued: true, jobId: (job as any)?.id }] }
    } catch (err: any) {
      throw new Error(`Failed to enqueue job: ${err.message}`)
    }
  }
}
