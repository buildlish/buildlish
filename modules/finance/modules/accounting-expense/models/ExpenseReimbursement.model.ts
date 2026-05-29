import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpenseReimbursement — the cash-out side: one row per disbursement.
 * Can bundle multiple claims (typical for payroll cycles) or be 1:1
 * with a claim. Links to the resulting Payment record for audit.
 */
@Model({
  tableName: 'acc_expense_reimbursements',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseReimbursement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // RBT-2026-00001
    reimbursementKind: {
      type: 'enum',
      enumName: 'acc_expense_reimbursement_kind_enum',
      enum: ['payroll_batch', 'bank_transfer', 'cash', 'card_offset', 'multi_currency'],
      required: true,
      default: 'bank_transfer',
    },

    payeeUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    payeeEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    claimIds: { type: 'jsonb' },                                                                     // [ExpenseClaim ids]
    claimsCount: { type: 'integer' },

    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },

    scheduledDate: { type: 'date' },
    paidDate: { type: 'date' },

    state: {
      type: 'enum',
      enumName: 'acc_expense_reimbursement_state_enum',
      enum: ['draft', 'scheduled', 'processing', 'paid', 'failed', 'cancelled'],
      required: true,
      default: 'draft',
    },

    paymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'SET NULL' } },
    payrollBatchRef: { type: 'string', length: 200 },                                                 // when paid via payroll
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    failureReason: { type: 'text' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['payeeUserId', 'state'] },
    { columns: ['state', 'scheduledDate'] },
    { columns: ['paymentId'] },
  ]
}
