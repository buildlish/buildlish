import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * RequestApprovalNode — pauses execution until a human (or quorum) decides.
 *
 * Creates a `workflow_approvals` row via ApprovalEngine.request(), sets
 * the WorkflowExecution to `waiting`, then throws a marker error the
 * executor recognises as a pause. ApprovalEngine.decide() flips the
 * execution's waitUntil so WorkflowScheduler resumes it on its next tick.
 *
 * Output routing:
 *   sourceHandle = 'approved' | 'rejected' | 'returned'
 *
 * Parameters:
 *   subjectModel, subjectId, subjectDisplay   — record this approval is for
 *   level                                     — chain position (default 1)
 *   mode                                      — first_response | all_must_approve | quorum_of_n
 *   quorumRequired                            — for quorum_of_n
 *   approverRule                              — ApproverRule object (see ApprovalEngine)
 *   dueAfterHours                             — sets dueAt = now + hours
 *   lineItems                                 — optional per-line approvals
 */
export class RequestApprovalNode implements IWorkflowNode {
  type = 'request_approval'
  category = 'action' as const
  name = 'Request Approval'
  description = 'Pause the workflow until one or more users decide. Routes on approved / rejected / returned.'
  inputs = 1
  outputs = 3

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const { ApprovalEngine } = await import('../../ApprovalEngine')
    const { WorkflowExecution } = await import('../../../models/WorkflowExecution.model')
    const { WorkflowApproval } = await import('../../../models/WorkflowApproval.model')

    // First call: create the approval, pause execution
    // Subsequent re-entry (after scheduler resume): find the existing approval row and resolve
    const existing: any[] = await (WorkflowApproval as any).findAll({
      where: { executionId: context.executionId, workflowNodeId: parameters.__nodeId || 'request_approval' },
      orderBy: [{ field: 'created_at', direction: 'desc' }],
      limit: 1,
    }).catch(() => [])

    if (existing.length > 0 && existing[0].decision !== 'pending') {
      const approval = existing[0]
      return {
        items: [{
          approvalId: approval.id,
          decision: approval.decision,
          decidedAt: approval.decidedAt,
          decidedByUserId: approval.decidedByUserId,
          comment: approval.comment,
          lineDecisions: approval.lineDecisions,
        }],
        routeTo: approval.decision === 'approved' ? 'approved'
               : approval.decision === 'rejected' ? 'rejected'
               : 'returned',
      }
    }

    if (existing.length > 0 && existing[0].decision === 'pending') {
      // Still pending — re-pause
      await WorkflowExecution.update(context.executionId, {
        status: 'waiting',
        waitingNodeId: parameters.__nodeId || 'request_approval',
        waitUntil: new Date(Date.now() + 60_000).toISOString(), // re-check in 60s in case decision arrives without trigger
      })
      throw Object.assign(new Error('WORKFLOW_WAITING'), { isWait: true })
    }

    // Fresh request
    const subjectModel = parameters.subjectModel || item.subjectModel || null
    const subjectId = parameters.subjectId || item.subjectId || item.id || null
    const subjectDisplay = parameters.subjectDisplay || item.name || (subjectModel && subjectId ? `${subjectModel}#${subjectId}` : undefined)
    const dueAt = parameters.dueAfterHours
      ? new Date(Date.now() + Number(parameters.dueAfterHours) * 3600 * 1000).toISOString()
      : parameters.dueAt || null

    const result = await ApprovalEngine.request({
      executionId: context.executionId,
      workflowNodeId: parameters.__nodeId || 'request_approval',
      subjectModel,
      subjectId,
      subjectDisplay,
      level: Number(parameters.level || 1),
      mode: parameters.mode || 'first_response',
      quorumRequired: Number(parameters.quorumRequired || 1),
      approverRule: parameters.approverRule,
      dueAt: dueAt || undefined,
      payloadSnapshot: item,
      lineItems: parameters.lineItems,
    })

    await WorkflowExecution.update(context.executionId, {
      status: 'waiting',
      waitingNodeId: parameters.__nodeId || 'request_approval',
      waitUntil: dueAt || new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    })

    throw Object.assign(new Error('WORKFLOW_WAITING_APPROVAL'), {
      isWait: true,
      approvalId: result.id,
    })
  }
}
