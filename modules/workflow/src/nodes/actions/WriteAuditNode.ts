import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'
import { AuditLogger } from '../../AuditLogger'

/**
 * WriteAuditNode — explicit audit log entry. Use to record a structured
 * compliance note that's tied to the subject record and signed into the
 * hash chain.
 */
export class WriteAuditNode implements IWorkflowNode {
  type = 'write_audit'
  category = 'action' as const
  name = 'Write Audit Entry'
  description = 'Record a structured audit event tied to a subject record. Signed into the tamper-evident chain.'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const subjectModel = parameters.subjectModel || item.subjectModel || null
    const subjectId = parameters.subjectId || item.subjectId || item.id || null
    const result = await AuditLogger.log({
      eventType: parameters.eventType || 'workflow_started',
      subjectModel,
      subjectId,
      executionId: context.executionId,
      workflowCode: context.workflowCode || undefined,
      nodeId: parameters.__nodeId,
      actorUserId: context.userId || null,
      payload: { note: parameters.note, tags: parameters.tags, data: parameters.data || item },
      chatter: parameters.chatterBody ? { body: parameters.chatterBody, subject: parameters.chatterSubject } : undefined,
    })
    return { items: [{ auditId: result.id, hash: result.hash }] }
  }
}
