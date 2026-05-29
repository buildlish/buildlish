import { BaseModel, Model } from '@buildlish/core'

/**
 * Employee bank account — for payroll direct deposit and expense
 * reimbursement. Multiple accounts allowed (primary + split-deposit
 * for savings), with `splitAmount` or `splitPercent` driving payroll
 * routing.
 */
@Model({
  tableName: 'hr_employee_bank_accounts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeBankAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    purpose: {
      type: 'enum',
      enumName: 'hr_emp_bank_purpose_enum',
      enum: ['salary', 'expense_reimbursement', 'bonus', 'commission', 'shared_with_salary', 'savings_split', 'pension', 'other'],
      default: 'salary',
    },
    isPrimary: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    accountHolderName: { type: 'string', required: true, length: 200 },
    bankName: { type: 'string', required: true, length: 200 },
    branchName: { type: 'string', length: 200 },
    branchCode: { type: 'string', length: 60 },

    accountNumber: { type: 'string', required: true, length: 60 },
    accountNumberMasked: { type: 'string', length: 60 },
    routingNumber: { type: 'string', length: 60 },
    swiftCode: { type: 'string', length: 60 },
    iban: { type: 'string', length: 60 },
    ifscCode: { type: 'string', length: 60 },
    sortCode: { type: 'string', length: 30 },
    bsbNumber: { type: 'string', length: 30 },
    bankCode: { type: 'string', length: 60 },

    accountType: {
      type: 'enum',
      enumName: 'hr_emp_bank_account_type_enum',
      enum: ['checking', 'current', 'savings', 'salary', 'joint', 'corporate_card', 'wallet', 'other'],
      default: 'savings',
    },
    currencyCode: { type: 'string', length: 10 },
    countryCode: { type: 'string', length: 5 },

    splitPercent: { type: 'decimal', precision: 5, scale: 2 },
    splitAmount: { type: 'decimal', precision: 18, scale: 2 },

    isVerified: { type: 'boolean', default: false },
    verifiedAt: { type: 'datetime' },
    verifiedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    verificationMethod: {
      type: 'enum',
      enumName: 'hr_emp_bank_verification_enum',
      enum: ['cancelled_cheque', 'penny_test', 'manual_review', 'bank_letter', 'open_banking', 'self_certified'],
    },

    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    state: {
      type: 'enum',
      enumName: 'hr_emp_bank_state_enum',
      enum: ['pending_verification', 'active', 'inactive', 'closed', 'rejected', 'archived'],
      default: 'pending_verification',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'isPrimary'] },
    { columns: ['employeeId', 'purpose'] },
    { columns: ['state'] },
  ]
}
