import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpenseApproval — one approver's decision on a claim. Multi-step
 * approval is N rows, ordered by `level`. Kept as a separate table
 * (not jsonb on claim) so each decision has full audit, comments, and
 * can be reassigned without losing prior history.
 */
@Model({
  tableName: 'acc_expense_approvals',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseApproval extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    claimId: { type: 'uuid', required: true, reference: { table: 'acc_expense_claims', field: 'id', onDelete: 'CASCADE' } },
    level: { type: 'integer', required: true },                                                     // 1,2,3 in approval chain

    approverUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approverRoleId: { type: 'uuid', reference: { table: 'acl_roles', field: 'id', onDelete: 'SET NULL' } },
    delegatedFromUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    decision: {
      type: 'enum',
      enumName: 'acc_expense_approval_decision_enum',
      enum: ['pending', 'approved', 'rejected', 'returned_for_revision', 'delegated', 'auto_approved', 'expired'],
      required: true,
      default: 'pending',
    },
    decidedAt: { type: 'datetime' },
    requestedAt: { type: 'datetime' },
    dueAt: { type: 'datetime' },

    comment: { type: 'text' },
    lineDecisions: { type: 'jsonb' },                                                                // [{lineId, decision, comment, adjustedAmount}]
  }

  static indexes = [
    { columns: ['claimId', 'level'] },
    { columns: ['approverUserId', 'decision'] },
    { columns: ['decision', 'dueAt'] },
  ]
}
