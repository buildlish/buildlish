import { BaseModel, Model } from '@buildlish/core'

/**
 * ApprovalStep — one node in a run's workflow graph. May represent a
 * single approver, an "all of these in parallel" branch, or an
 * "amount-tier" decision. Each step records its own assignment,
 * deadline, escalation, and outcome.
 */
@Model({
  tableName: 'acc_approval_steps',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ApprovalStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'CASCADE' } },
    stepCodeInPolicy: { type: 'string', length: 60 },                           // matches policy.steps[i].id

    sequence: { type: 'integer', required: true },
    branchKey: { type: 'string', length: 60 },                                  // when in parallel, which branch

    stepKind: {
      type: 'enum',
      enumName: 'acc_approval_step_kind_enum',
      enum: ['user', 'role', 'manager_chain', 'department_head', 'amount_tier', 'parallel_all', 'parallel_any', 'conditional', 'review_only', 'compliance_check', 'system_check'],
      required: true,
      default: 'role',
    },
    title: { type: 'string', length: 200 },
    description: { type: 'text' },

    // ─── Assignment ────────────────────────────────────────────────
    assignedUserIds: { type: 'jsonb' },                                         // [user ids] — all expected to act for `parallel_all`
    assignedRoleId: { type: 'uuid', reference: { table: 'acl_roles', field: 'id', onDelete: 'SET NULL' } },
    assignedRoleCode: { type: 'string', length: 60 },                           // denorm
    assignedFallbackUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_approval_step_state_enum',
      enum: ['pending', 'in_progress', 'approved', 'rejected', 'returned', 'skipped', 'reassigned', 'escalated', 'expired', 'auto_approved'],
      required: true,
      default: 'pending',
    },
    enteredAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },

    // ─── Deadlines / escalation ────────────────────────────────────
    slaHours: { type: 'integer' },
    dueAt: { type: 'datetime' },
    escalateToRoleCode: { type: 'string', length: 60 },
    escalateToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    escalatedAt: { type: 'datetime' },
    escalationCount: { type: 'integer', default: 0 },

    // ─── Outcome (cached from ApprovalAction rows) ─────────────────
    approvalsRequired: { type: 'integer', default: 1 },
    approvalsReceived: { type: 'integer', default: 0 },
    rejectionsReceived: { type: 'integer', default: 0 },
    decidedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    decidedAt: { type: 'datetime' },
    decisionRationale: { type: 'text' },

    // ─── Conditional next step ─────────────────────────────────────
    nextStepIdsOnApprove: { type: 'jsonb' },
    nextStepIdsOnReject: { type: 'jsonb' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['runId', 'sequence'] },
    { columns: ['state'] },
    { columns: ['assignedRoleCode', 'state'] },
    { columns: ['dueAt', 'state'] },
  ]
}
