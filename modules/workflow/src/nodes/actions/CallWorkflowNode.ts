import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class CallWorkflowNode implements IWorkflowNode {
  type = 'call_workflow'
  category = 'action' as const
  name = 'Call Workflow'
  description = 'Execute another workflow as a sub-workflow and return its output'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const { workflowCode, workflowId, inputMapping } = parameters

    if (context.depth >= 10) {
      throw new Error('Maximum sub-workflow depth (10) exceeded')
    }

    const { Workflow } = await import('../../models/Workflow.model')
    const { WorkflowExecutor } = await import('../../WorkflowExecutor')

    let wfId = workflowId
    if (!wfId && workflowCode) {
      const wf = await (Workflow as any).findOne({ code: workflowCode })
      if (!wf) throw new Error(`Sub-workflow "${workflowCode}" not found`)
      wfId = wf.id
    }

    if (!wfId) throw new Error('Call Workflow requires workflowCode or workflowId')

    // Map input data
    const subInput = inputMapping
      ? Object.fromEntries(Object.entries(inputMapping).map(([key, expr]) => [key, input.items[0]?.[expr as string]]))
      : input.items[0]

    const result = await WorkflowExecutor.execute(wfId, subInput, 'sub_workflow', {
      depth: context.depth + 1,
    })

    return {
      items: Array.isArray(result.outputData) ? result.outputData : [result.outputData || {}],
      metadata: { subExecutionId: result.id, subStatus: result.status },
    }
  }
}
