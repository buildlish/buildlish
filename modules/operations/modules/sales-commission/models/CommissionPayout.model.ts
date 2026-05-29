import { BaseModel, Model } from '@buildlish/core'

/**
 * CommissionPayout — one rep's commission for a payout cycle. Bundles
 * all locked-for-payout CommissionSplit rows in the cycle window into a
 * single payable amount routed to Payroll, BillPay, or a wallet credit.
 */
@Model({
  tableName: 'ops_commission_payouts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CommissionPayout extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    salesRepUserId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' } },
    salesTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },

    cycleStartDate: { type: 'date', required: true },
    cycleEndDate: { type: 'date', required: true },
    payoutDate: { type: 'date' },

    // ─── Composition ──────────────────────────────────────────────
    splitIds: { type: 'jsonb' },                                                // [CommissionSplit ids]
    accrualCount: { type: 'integer', default: 0 },
    grossAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    clawbackAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    adjustmentAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    netAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    currencyCode: { type: 'string', length: 3 },
    taxWithholdingAmount: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Routing ──────────────────────────────────────────────────
    payoutVia: {
      type: 'enum',
      enumName: 'ops_commission_payout_via_enum',
      enum: ['payroll_addition', 'separate_payment_run', 'wallet_credit', 'manual'],
      required: true,
      default: 'payroll_addition',
    },
    payrollPeriodCode: { type: 'string', length: 60 },                           // links HR payroll period
    paymentRunId: { type: 'uuid', reference: { table: 'acc_payment_runs', field: 'id', onDelete: 'SET NULL' } },
    paymentInstructionId: { type: 'uuid', reference: { table: 'acc_payment_instructions', field: 'id', onDelete: 'SET NULL' } },

    // ─── Lifecycle ────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_commission_payout_state_enum',
      enum: ['draft', 'pending_review', 'pending_approval', 'approved', 'queued_for_payment', 'paid', 'disputed', 'cancelled', 'reversed'],
      required: true,
      default: 'draft',
    },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },
    paidAt: { type: 'datetime' },

    // ─── Rep portal ───────────────────────────────────────────────
    statementDocumentId: { type: 'uuid' },                                       // pdf attached to doc_documents
    repViewedAt: { type: 'datetime' },
    repAcknowledgedAt: { type: 'datetime' },
    disputeFiled: { type: 'boolean', default: false },
    disputeReason: { type: 'string', length: 500 },

    // ─── GL posting ───────────────────────────────────────────────
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['salesRepUserId', 'cycleEndDate'] },
    { columns: ['state', 'payoutDate'] },
    { columns: ['paymentRunId'] },
  ]
}
