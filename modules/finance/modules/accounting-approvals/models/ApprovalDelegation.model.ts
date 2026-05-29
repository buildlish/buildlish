import { BaseModel, Model } from '@buildlish/core'

/**
 * ApprovalDelegation — "Alice is on vacation March 1–15, route her
 * approvals to Bob (or to her manager if Bob is unavailable)". The
 * engine honours delegations when assigning steps and stamps each
 * action with the `delegationId` for audit.
 */
@Model({
  tableName: 'acc_approval_delegations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ApprovalDelegation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    fromUserId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    toUserId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' } },
    fallbackToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    delegationKind: {
      type: 'enum',
      enumName: 'acc_approval_delegation_kind_enum',
      enum: ['out_of_office', 'permanent', 'role_specific', 'amount_capped', 'role_and_amount', 'one_off'],
      required: true,
      default: 'out_of_office',
    },

    // ─── Scope ─────────────────────────────────────────────────────
    scopePolicyIds: { type: 'jsonb' },                                          // [policy ids] — null = all
    scopeRoleCodes: { type: 'jsonb' },                                          // ['finance_manager','cfo']
    scopeModels: { type: 'jsonb' },                                             // ['acc_invoices','acc_payments']
    maxAmount: { type: 'decimal', precision: 24, scale: 6 },                     // up to this only
    maxAmountCurrencyCode: { type: 'string', length: 3 },

    // ─── Validity ──────────────────────────────────────────────────
    effectiveFrom: { type: 'datetime', required: true },
    effectiveTo: { type: 'datetime' },
    isActive: { type: 'boolean', default: true, required: true },
    revokedAt: { type: 'datetime' },
    revokedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Behaviour ─────────────────────────────────────────────────
    notifyDelegatee: { type: 'boolean', default: true },
    notifyOriginatorOnAct: { type: 'boolean', default: true },

    reason: { type: 'string', length: 300 },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['fromUserId', 'isActive'] },
    { columns: ['toUserId'] },
    { columns: ['effectiveFrom', 'effectiveTo'] },
    { columns: ['delegationKind'] },
  ]
}
