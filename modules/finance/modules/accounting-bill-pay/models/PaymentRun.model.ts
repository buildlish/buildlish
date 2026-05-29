import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentRun — a batched, scheduled run that pays N vendor bills
 * through one source bank account on one date. Replaces the manual
 * weekly "go through Open Bills and pay each" ritual.
 *
 * Lifecycle: draft → instructions_added → ready_for_approval →
 * approved → file_generated → file_dispatched → settled (per
 * confirmation) → reconciled.
 *
 * Better than Bill.com / Tipalti / SAP Ariba:
 *   - One run pays N currencies through one source — engine groups
 *     instructions by destination format and emits multiple files.
 *   - `approvalRunId` ties to the universal accounting-approvals engine.
 *   - Idempotency: `idempotencyKey` prevents re-runs from double-paying
 *     even if the bank file is uploaded twice.
 */
@Model({
  tableName: 'acc_payment_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // PR-2026-00012
    name: { type: 'string', length: 200 },
    description: { type: 'text' },

    runKind: {
      type: 'enum',
      enumName: 'acc_payment_run_kind_enum',
      enum: ['scheduled_batch', 'ad_hoc', 'priority_one_off', 'reimbursement_batch', 'payroll_payout', 'tax_remittance', 'investor_distribution'],
      required: true,
      default: 'scheduled_batch',
    },

    sourceBankAccountId: { type: 'uuid', required: true, reference: { table: 'bank_accounts', field: 'id', onDelete: 'RESTRICT' } },
    sourceCurrencyCode: { type: 'string', length: 3 },
    paymentDate: { type: 'date', required: true },
    valueDate: { type: 'date' },

    paymentMethod: {
      type: 'enum',
      enumName: 'acc_payment_run_method_enum',
      enum: ['ach', 'sepa_credit', 'sepa_instant', 'wire_swift', 'wire_domestic', 'rtgs', 'bacs', 'eft_canada', 'check_print', 'pix', 'upi', 'sadad_bill', 'mobile_wallet', 'mixed'],
      required: true,
      default: 'wire_swift',
    },

    // ─── Aggregates ────────────────────────────────────────────────
    instructionsCount: { type: 'integer', default: 0 },
    totalAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },     // in source currency
    payeeCount: { type: 'integer', default: 0 },

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_payment_run_state_enum',
      enum: ['draft', 'instructions_added', 'pending_review', 'awaiting_approval', 'approved', 'rejected', 'file_generating', 'file_generated', 'file_dispatched', 'partially_settled', 'settled', 'reconciled', 'cancelled', 'failed', 'on_hold'],
      required: true,
      default: 'draft',
    },
    initiatedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    initiatedAt: { type: 'datetime' },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    dispatchedAt: { type: 'datetime' },
    dispatchedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    settledAt: { type: 'datetime' },

    // ─── Selection criteria (template-style) ───────────────────────
    selectionCriteria: { type: 'jsonb' },
    /**
     * { dueOnOrBefore: '2026-06-15', currencies: ['SAR'],
     *   vendorIds: null, vendorTags: ['priority_vendor'],
     *   includeOverdueOnly: false, minAmount: 0 }
     */

    // ─── Output ────────────────────────────────────────────────────
    bankFileExportIds: { type: 'jsonb' },                                       // [BankFileExport ids]
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    paymentIds: { type: 'jsonb' },                                              // [Payment ids generated]

    idempotencyKey: { type: 'string', length: 200, unique: true },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state', 'paymentDate'] },
    { columns: ['sourceBankAccountId', 'paymentDate'] },
    { columns: ['paymentDate'] },
  ]
}
