import { BaseModel, Model } from '@buildlish/core'

/**
 * Loan repayment — the actual money movement: a payroll deduction line,
 * a bank credit, or a manual settlement. Tied back to one schedule row
 * when it pays an instalment cleanly, or split via a sibling row when
 * an over-payment spans the next instalment.
 */
@Model({
  tableName: 'hr_loan_repayments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LoanRepayment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    agreementId: { type: 'uuid', required: true, reference: { table: 'hr_loan_agreements', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    scheduleId: { type: 'uuid', reference: { table: 'hr_loan_schedules', field: 'id', onDelete: 'SET NULL' } },

    paymentDate: { type: 'date', required: true },
    paymentMethod: {
      type: 'enum',
      enumName: 'hr_loan_repayment_method_enum',
      enum: ['payroll_deduction', 'bank_transfer', 'cheque', 'cash', 'card', 'set_off', 'waiver'],
      required: true,
    },
    paymentReference: { type: 'string', length: 200 },

    amount: { type: 'decimal', precision: 18, scale: 2, required: true },
    principalComponent: { type: 'decimal', precision: 18, scale: 2 },
    interestComponent: { type: 'decimal', precision: 18, scale: 2 },
    feeComponent: { type: 'decimal', precision: 18, scale: 2 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },
    receiptUrl: { type: 'string', length: 500 },

    isReversed: { type: 'boolean', default: false },
    reversalReason: { type: 'string', length: 300 },
    reversedAt: { type: 'datetime' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['agreementId', 'paymentDate'] },
    { columns: ['scheduleId'] },
    { columns: ['payrollRunId'] },
  ]
}
