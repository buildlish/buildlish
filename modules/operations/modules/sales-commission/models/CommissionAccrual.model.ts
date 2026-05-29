import { BaseModel, Model } from '@buildlish/core'

/**
 * CommissionAccrual — one earning event. Created when the trigger
 * event fires (order confirmed / invoice paid / etc). Records the
 * deal, the basis amount, the tier(s) applied, and the computed
 * commission earned (pre-split).
 *
 * For multi-rep deals, sister `CommissionSplit` rows divide the
 * accrual across reps with split-weight percentages.
 *
 * Clawbacks append a new accrual row with `accrualKind='clawback'`
 * and a negative amount — never edit prior rows (audit safety).
 */
@Model({
  tableName: 'ops_commission_accruals',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CommissionAccrual extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    planId: { type: 'uuid', required: true, reference: { table: 'ops_commission_plans', field: 'id', onDelete: 'RESTRICT' } },
    assignmentId: { type: 'uuid', reference: { table: 'ops_commission_assignments', field: 'id', onDelete: 'SET NULL' } },

    accrualKind: {
      type: 'enum',
      enumName: 'ops_commission_accrual_kind_enum',
      enum: ['earn', 'clawback', 'adjustment', 'spiff_bonus', 'override_manager', 'team_bonus', 'true_up'],
      required: true,
      default: 'earn',
    },

    // ─── Trigger ──────────────────────────────────────────────────
    triggerEvent: { type: 'string', length: 60 },
    triggeredAt: { type: 'datetime', required: true },
    sourceModel: { type: 'string', length: 100 },                                // 'ops_sales_orders','acc_payments'
    sourceRecordId: { type: 'uuid' },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    paymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'SET NULL' } },

    // ─── Computation snapshot ─────────────────────────────────────
    currencyCode: { type: 'string', required: true, length: 3 },
    basisAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    basisKind: { type: 'string', length: 60 },                                   // e.g. 'untaxed_amount'
    appliedTierIds: { type: 'jsonb' },                                           // [tier ids hit]
    effectiveRatePct: { type: 'decimal', precision: 9, scale: 4 },
    grossEarnedAmount: { type: 'decimal', precision: 24, scale: 6 },             // before splits / clawbacks
    capAppliedAmount: { type: 'decimal', precision: 24, scale: 6 },              // negative if capped
    netAccrualAmount: { type: 'decimal', precision: 24, scale: 6, required: true },   // signed (+earn / −clawback)

    // ─── Lifecycle ────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_commission_accrual_state_enum',
      enum: ['provisional', 'approved', 'locked_for_payout', 'paid', 'reversed', 'disputed', 'cancelled'],
      required: true,
      default: 'provisional',
    },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    paidAt: { type: 'datetime' },

    // ─── Reversal / clawback linkage ──────────────────────────────
    reversedByAccrualId: { type: 'uuid', reference: { table: 'ops_commission_accruals', field: 'id', onDelete: 'SET NULL' } },
    reversesAccrualId: { type: 'uuid', reference: { table: 'ops_commission_accruals', field: 'id', onDelete: 'SET NULL' } },
    reverseReason: { type: 'string', length: 300 },

    // ─── Payout linkage ───────────────────────────────────────────
    payoutId: { type: 'uuid', reference: { table: 'ops_commission_payouts', field: 'id', onDelete: 'SET NULL' } },

    // ─── GL posting ───────────────────────────────────────────────
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['planId', 'triggeredAt'] },
    { columns: ['assignmentId', 'state'] },
    { columns: ['state', 'triggeredAt'] },
    { columns: ['salesOrderId'] },
    { columns: ['invoiceId'] },
    { columns: ['payoutId'] },
  ]
}
