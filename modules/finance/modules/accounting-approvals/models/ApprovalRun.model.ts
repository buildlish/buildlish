import { BaseModel, Model } from '@buildlish/core'

/**
 * ApprovalRun — one document going through one policy. Snapshots the
 * policy's steps at start time so in-flight runs are immune to policy
 * edits.
 */
@Model({
  tableName: 'acc_approval_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ApprovalRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // APRV-2026-00012
    policyId: { type: 'uuid', required: true, reference: { table: 'acc_approval_policies', field: 'id', onDelete: 'RESTRICT' } },
    policyVersion: { type: 'integer' },
    policySnapshot: { type: 'jsonb' },                                          // frozen steps at start

    // ─── Subject document (polymorphic) ────────────────────────────
    subjectModel: { type: 'string', required: true, length: 100 },
    subjectRecordId: { type: 'uuid', required: true },
    subjectCode: { type: 'string', length: 100 },                               // denorm display
    subjectLabel: { type: 'string', length: 300 },
    subjectAmount: { type: 'decimal', precision: 24, scale: 6 },
    subjectCurrencyCode: { type: 'string', length: 3 },
    subjectPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    subjectSnapshot: { type: 'jsonb' },                                         // key fields at submit time (for "what changed" audit)

    // ─── Initiator ─────────────────────────────────────────────────
    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    submittedAt: { type: 'datetime' },
    onBehalfOfUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    requesterComment: { type: 'text' },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_approval_run_state_enum',
      enum: ['draft', 'in_progress', 'awaiting_approval', 'partially_approved', 'approved', 'rejected', 'returned_for_changes', 'cancelled', 'recalled', 'expired', 'auto_approved', 'auto_rejected', 'skipped'],
      required: true,
      default: 'draft',
    },
    currentStepIds: { type: 'jsonb' },                                          // [step ids currently waiting for action]
    completedAt: { type: 'datetime' },
    finalOutcome: {
      type: 'enum',
      enumName: 'acc_approval_run_outcome_enum',
      enum: ['pending', 'approved', 'rejected', 'returned', 'cancelled', 'expired', 'auto_approved'],
      default: 'pending',
    },
    finalOutcomeReason: { type: 'string', length: 500 },

    // ─── Subject linkage outputs ───────────────────────────────────
    subjectStateBefore: { type: 'string', length: 60 },
    subjectStateAfter: { type: 'string', length: 60 },
    appliedEffectEvent: { type: 'string', length: 200 },                         // event we emitted on approve

    // ─── Timing ────────────────────────────────────────────────────
    expectedCloseAt: { type: 'datetime' },
    elapsedHours: { type: 'decimal', precision: 9, scale: 2 },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['subjectModel', 'subjectRecordId'] },
    { columns: ['policyId', 'state'] },
    { columns: ['submittedByUserId'] },
    { columns: ['submittedAt'] },
  ]
}
