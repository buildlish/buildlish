import { BaseModel, Model } from '@buildlish/core'

/**
 * Loan schedule — one row per scheduled instalment with its planned
 * principal/interest split, the resulting balance after, and the
 * payment-state. Repayments link back via `scheduleId` so over-/under-
 * payments can be reconciled per row.
 */
@Model({
  tableName: 'hr_loan_schedules',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LoanSchedule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    agreementId: { type: 'uuid', required: true, reference: { table: 'hr_loan_agreements', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    instalmentNumber: { type: 'integer', required: true },
    dueDate: { type: 'date', required: true },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },

    openingBalance: { type: 'decimal', precision: 18, scale: 2 },
    principalDue: { type: 'decimal', precision: 18, scale: 2 },
    interestDue: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    feeDue: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    totalDue: { type: 'decimal', precision: 18, scale: 2 },
    closingBalance: { type: 'decimal', precision: 18, scale: 2 },

    principalPaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    interestPaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    feePaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    totalPaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },
    paidAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_loan_schedule_state_enum',
      enum: ['pending', 'partially_paid', 'paid', 'overdue', 'waived', 'restructured', 'skipped'],
      default: 'pending',
      required: true,
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['agreementId', 'instalmentNumber'] },
    { columns: ['employeeId', 'dueDate'] },
    { columns: ['state'] },
    { columns: ['payrollRunId'] },
  ]
}
