import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * AskUserNode — interactive form prompt. Pauses until the user submits
 * a typed form. Different from RequestApproval — collects data, not
 * yes/no.
 *
 * Models the prompt as an approval row whose decision is `approved`
 * once submitted, with the form payload stored in `payloadSnapshot`.
 */
export class AskUserNode implements IWorkflowNode {
  type = 'ask_user'
  category = 'action' as const
  name = 'Ask User'
  description = 'Pause the workflow and ask a user to fill in a form. Routes on submit / cancel.'
  inputs = 1
  outputs = 2

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const { ApprovalEngine } = await import('../../ApprovalEngine')
    const { WorkflowExecution } = await import('../../../models/WorkflowExecution.model')
    const { WorkflowApproval } = await import('../../../models/WorkflowApproval.model')

    const existing: any[] = await (WorkflowApproval as any).findAll({
      where: { executionId: context.executionId, workflowNodeId: parameters.__nodeId || 'ask_user' },
      orderBy: [{ field: 'created_at', direction: 'desc' }],
      limit: 1,
    }).catch(() => [])

    if (existing.length > 0 && existing[0].decision !== 'pending') {
      const a = existing[0]
      return {
        items: [{ ...(a.payloadSnapshot || {}), askUserId: a.id, decision: a.decision }],
        routeTo: a.decision === 'rejected' ? 'cancelled' : 'submitted',
      }
    }

    await ApprovalEngine.request({
      executionId: context.executionId,
      workflowNodeId: parameters.__nodeId || 'ask_user',
      subjectModel: parameters.subjectModel || item.subjectModel,
      subjectId: parameters.subjectId || item.subjectId || item.id,
      subjectDisplay: parameters.title || 'Form input requested',
      mode: 'first_response',
      approverRule: parameters.approverRule || { type: 'static_users', userIds: parameters.userIds || [] },
      payloadSnapshot: { formSchema: parameters.formSchema, prefill: item },
    })

    await WorkflowExecution.update(context.executionId, {
      status: 'waiting',
      waitingNodeId: parameters.__nodeId || 'ask_user',
      waitUntil: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    })
    throw Object.assign(new Error('WORKFLOW_WAITING_USER_INPUT'), { isWait: true })
  }
}
