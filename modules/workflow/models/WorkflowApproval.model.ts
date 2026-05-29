import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'workflow_approvals',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class WorkflowApproval extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    executionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'workflow_executions', field: 'id', onDelete: 'CASCADE' },
    },
    workflowNodeId: { type: 'string', length: 100, required: true },

    // What this approval is about
    subjectModel: { type: 'string', length: 100 },
    subjectId: { type: 'uuid' },
    subjectDisplay: { type: 'string', length: 300 },

    // Chain position
    level: { type: 'integer', default: 1 },
    quorumRequired: { type: 'integer', default: 1 },
    quorumReceived: { type: 'integer', default: 0 },

    // Assignment
    assigneeUserIds: { type: 'jsonb' },
    assigneeRoleCode: { type: 'string', length: 100 },
    delegatedFromUserId: { type: 'uuid' },
    delegatedToUserId: { type: 'uuid' },

    // Timing
    dueAt: { type: 'datetime' },
    escalatedAt: { type: 'datetime' },
    escalatedToUserId: { type: 'uuid' },

    // Decision
    decision: {
      type: 'enum',
      enumName: 'wf_approval_decision_enum',
      enum: ['pending', 'approved', 'rejected', 'returned', 'delegated', 'auto_approved', 'expired', 'superseded'],
      default: 'pending',
      required: true,
    },
    decidedAt: { type: 'datetime' },
    decidedByUserId: { type: 'uuid' },
    comment: { type: 'text' },

    // Mode for parent RequestApproval node
    mode: {
      type: 'enum',
      enumName: 'wf_approval_mode_enum',
      enum: ['first_response', 'all_must_approve', 'quorum_of_n'],
      default: 'first_response',
    },

    // Per-line decisions (e.g. expense lines)
    lineDecisions: { type: 'jsonb' },

    // Frozen snapshot at request time — auditors care
    payloadSnapshot: { type: 'jsonb' },

    // Optional cryptographic signature for `RequestSignature` flows
    signature: { type: 'text' },

    // Resume hook: when decided, this triggers a workflow continuation
    resumesExecution: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['executionId'] },
    { columns: ['decision', 'dueAt'], name: 'idx_wf_approval_due_sweep' },
    { columns: ['subjectModel', 'subjectId'], name: 'idx_wf_approval_subject' },
    { columns: ['decidedByUserId'] },
  ]

  static actions = {
    approve: { label: 'Approve', method: 'action_approve', multi: true, states: ['pending'] },
    reject: { label: 'Reject', method: 'action_reject', multi: true, states: ['pending'] },
    delegate: { label: 'Delegate', method: 'action_delegate', multi: false, states: ['pending'] },
    return_for_revision: { label: 'Return for revision', method: 'action_return', multi: false, states: ['pending'] },
  }

  static async action_approve(ids: string[], params?: any): Promise<{ message: string }> {
    const { ApprovalEngine } = await import('../src/ApprovalEngine')
    let n = 0
    for (const id of ids) {
      await ApprovalEngine.decide(id, {
        decision: 'approved',
        comment: params?.comment,
        decidedByUserId: params?.userId,
      })
      n++
    }
    return { message: `${n} approval(s) approved` }
  }

  static async action_reject(ids: string[], params?: any): Promise<{ message: string }> {
    const { ApprovalEngine } = await import('../src/ApprovalEngine')
    let n = 0
    for (const id of ids) {
      await ApprovalEngine.decide(id, {
        decision: 'rejected',
        comment: params?.comment,
        decidedByUserId: params?.userId,
      })
      n++
    }
    return { message: `${n} approval(s) rejected` }
  }

  static async action_delegate(ids: string[], params?: any): Promise<{ message: string }> {
    const { ApprovalEngine } = await import('../src/ApprovalEngine')
    await ApprovalEngine.delegate(ids[0], {
      toUserId: params?.toUserId,
      comment: params?.comment,
      byUserId: params?.userId,
    })
    return { message: `Delegated to ${params?.toUserId}` }
  }

  static async action_return(ids: string[], params?: any): Promise<{ message: string }> {
    const { ApprovalEngine } = await import('../src/ApprovalEngine')
    await ApprovalEngine.decide(ids[0], {
      decision: 'returned',
      comment: params?.comment,
      decidedByUserId: params?.userId,
    })
    return { message: 'Returned for revision' }
  }
}
