import { BaseModel, Model } from '@buildlish/core'

/**
 * ApprovalAction — append-only log of every action taken on a step:
 * approve, reject, return-for-changes, reassign, delegate, comment.
 * One step can collect many actions (e.g. parallel_all step needs
 * multiple approves).
 */
@Model({
  tableName: 'acc_approval_actions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ApprovalAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'CASCADE' } },
    stepId: { type: 'uuid', reference: { table: 'acc_approval_steps', field: 'id', onDelete: 'CASCADE' } },

    actionKind: {
      type: 'enum',
      enumName: 'acc_approval_action_kind_enum',
      enum: ['approve', 'reject', 'return_for_changes', 'comment', 'request_info', 'attach_document', 'reassign', 'delegate', 'recall', 'escalate', 'auto_approve', 'auto_reject', 'system_skip'],
      required: true,
    },
    occurredAt: { type: 'datetime', required: true },

    // ─── Actor ─────────────────────────────────────────────────────
    actorUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    actorRoleCode: { type: 'string', length: 60 },
    onBehalfOfUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },        // when delegate acts for someone
    delegationId: { type: 'uuid', reference: { table: 'acc_approval_delegations', field: 'id', onDelete: 'SET NULL' } },

    // ─── Content ───────────────────────────────────────────────────
    comment: { type: 'text' },
    attachmentIds: { type: 'jsonb' },                                           // [doc_documents ids]
    decisionFactors: { type: 'jsonb' },                                          // [{factor, weight, note}] — for AI / future learning

    // ─── Reassignment context ─────────────────────────────────────
    reassignedToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reassignmentReason: { type: 'string', length: 300 },

    // ─── Audit hardening ───────────────────────────────────────────
    actorIp: { type: 'string', length: 60 },
    actorUserAgent: { type: 'string', length: 500 },
    twoFactorVerifiedAt: { type: 'datetime' },                                  // if policy required step-up auth
    signatureRef: { type: 'string', length: 200 },                              // e.g. WebAuthn assertion ref

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['runId', 'occurredAt'] },
    { columns: ['stepId', 'actionKind'] },
    { columns: ['actorUserId', 'actionKind'] },
    { columns: ['actionKind'] },
  ]
}
