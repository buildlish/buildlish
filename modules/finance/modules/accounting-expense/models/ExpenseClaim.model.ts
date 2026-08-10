import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpenseClaim — a header grouping one or more expense lines submitted
 * by an employee for approval and reimbursement (or, for card-pay,
 * for substantiation only).
 */
@Model({
  tableName: 'acc_expense_claims',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseClaim extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // EXP-2026-00001
    name: { type: 'string', length: 200 },                                       // 'Riyadh trip — Mar 2026'

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'RESTRICT' } },
    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    claimKind: {
      type: 'enum',
      enumName: 'acc_expense_claim_kind_enum',
      enum: ['cash_reimbursement', 'card_substantiation', 'mileage', 'per_diem', 'advance', 'mixed'],
      required: true,
      default: 'cash_reimbursement',
    },

    // ─── Trip / period context ─────────────────────────────────────
    purpose: { type: 'string', length: 300 },
    tripStartDate: { type: 'date' },
    tripEndDate: { type: 'date' },
    destination: { type: 'string', length: 200 },

    // ─── Money ──────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3, required: true },
    totalAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    reimbursableAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    nonReimbursableAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },             // policy violations, cash advance offsets
    advanceAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },                     // prior cash advance to be netted
    reimbursedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── State machine ──────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_expense_claim_state_enum',
      enum: ['draft', 'submitted', 'pending_manager', 'pending_finance', 'approved', 'rejected', 'paid', 'cancelled', 'returned_for_revision'],
      required: true,
      default: 'draft',
    },
    submittedAt: { type: 'datetime' },
    approvedAt: { type: 'datetime' },
    rejectedAt: { type: 'datetime' },
    rejectionReason: { type: 'text' },
    paidAt: { type: 'datetime' },

    // ─── Posting + reimbursement ───────────────────────────────────
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    reimbursementMethod: {
      type: 'enum',
      enumName: 'acc_expense_claim_reimbursement_method_enum',
      enum: ['payroll', 'bank_transfer', 'cash', 'card_offset', 'employee_owes_company', 'none'],
      default: 'payroll',
    },
    reimbursementId: { type: 'uuid', reference: { table: 'acc_expense_reimbursements', field: 'id', onDelete: 'SET NULL' } },
    relatedBillId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },                  // some orgs route via a vendor bill

    // ─── Multi-dim ──────────────────────────────────────────────────
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    customerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },                          // billable to customer
    isBillableToCustomer: { type: 'boolean', default: false },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'state'] },
    { columns: ['state'] },
    { columns: ['submittedAt'] },
    { columns: ['projectId'] },
    { columns: ['customerId', 'isBillableToCustomer'] },
  ]
}
