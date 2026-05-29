import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'workflow_audit_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class WorkflowAuditEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // What event
    eventType: {
      type: 'enum',
      enumName: 'wf_audit_event_type_enum',
      enum: [
        'state_transition', 'approval_requested', 'approval_decided',
        'approval_delegated', 'approval_escalated', 'node_failed',
        'workflow_started', 'workflow_completed', 'workflow_cancelled',
        'override_applied', 'budget_exceeded',
      ],
      required: true,
    },

    // Subject of the event
    subjectModel: { type: 'string', length: 100 },
    subjectId: { type: 'uuid' },

    // Origin
    workflowId: { type: 'uuid' },
    workflowCode: { type: 'string', length: 100 },
    executionId: { type: 'uuid' },
    nodeId: { type: 'string', length: 100 },

    // Actor
    actorUserId: { type: 'uuid' },
    actorRoleCode: { type: 'string', length: 100 },

    // State transitions
    fromState: { type: 'string', length: 100 },
    toState: { type: 'string', length: 100 },

    // Payload — diff, comment, reason, error, etc.
    payload: { type: 'jsonb' },

    // Tamper-evidence chain: HMAC(prev_hash || payload)
    prevHash: { type: 'string', length: 64 },
    hash: { type: 'string', length: 64 },
  }

  static indexes = [
    { columns: ['subjectModel', 'subjectId', 'created_at'], name: 'idx_wf_audit_subject_time' },
    { columns: ['executionId'] },
    { columns: ['workflowCode'] },
    { columns: ['eventType'] },
  ]
}
