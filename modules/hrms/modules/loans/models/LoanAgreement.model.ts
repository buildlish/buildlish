import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Loan agreement — the signed instrument. Created once an application
 * is fully approved; the running ledger of disbursal, balance,
 * interest accrued and repayments-to-date lives here so a single read
 * answers "what does this employee still owe?".
 */
@Model({
  tableName: 'hr_loan_agreements',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LoanAgreement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    applicationId: { type: 'uuid', reference: { table: 'hr_loan_applications', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    productId: { type: 'uuid', required: true, reference: { table: 'hr_loan_products', field: 'id', onDelete: 'SET NULL' } },

    principalAmount: { type: 'decimal', precision: 18, scale: 2, required: true },
    interestRate: { type: 'decimal', precision: 6, scale: 4, default: '0' },
    interestType: {
      type: 'enum',
      enumName: 'hr_loan_agreement_interest_type_enum',
      enum: ['interest_free', 'flat', 'reducing_balance', 'subsidised', 'market_rate'],
      default: 'interest_free',
    },
    processingFee: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    insurancePremium: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    tenureMonths: { type: 'integer', required: true },
    instalmentAmount: { type: 'decimal', precision: 18, scale: 2 },
    repaymentFrequency: {
      type: 'enum',
      enumName: 'hr_loan_agreement_repayment_freq_enum',
      enum: ['monthly', 'biweekly', 'weekly', 'quarterly'],
      default: 'monthly',
    },
    repaymentMode: {
      type: 'enum',
      enumName: 'hr_loan_agreement_repayment_mode_enum',
      enum: ['payroll_deduction', 'standing_order', 'bank_transfer', 'mixed'],
      default: 'payroll_deduction',
    },

    startDate: { type: 'date', required: true },
    firstInstalmentDate: { type: 'date' },
    expectedEndDate: { type: 'date' },
    actualEndDate: { type: 'date' },

    disbursementDate: { type: 'date' },
    disbursementMethod: {
      type: 'enum',
      enumName: 'hr_loan_agreement_disburse_method_enum',
      enum: ['bank_transfer', 'cheque', 'cash', 'split_with_payroll', 'direct_to_vendor'],
      default: 'bank_transfer',
    },
    disbursementAmount: { type: 'decimal', precision: 18, scale: 2 },
    disbursedTo: { type: 'string', length: 200 },
    disbursementReference: { type: 'string', length: 200 },

    totalInterestAccrued: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    totalPaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    principalPaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    interestPaid: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    outstandingBalance: { type: 'decimal', precision: 18, scale: 2 },
    arrearsAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    missedInstalments: { type: 'integer', default: 0 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    guarantor1EmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    guarantor2EmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    agreementUrl: { type: 'string', length: 500 },
    signedAt: { type: 'datetime' },
    signedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    earlySettlementDate: { type: 'date' },
    earlySettlementFee: { type: 'decimal', precision: 18, scale: 2 },
    writeOffAmount: { type: 'decimal', precision: 18, scale: 2 },
    writeOffReason: { type: 'string', length: 300 },

    state: {
      type: 'enum',
      enumName: 'hr_loan_agreement_state_enum',
      enum: ['draft', 'signed', 'disbursed', 'active', 'arrears', 'restructured', 'paid_off', 'early_settled', 'written_off', 'cancelled'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['productId'] },
    { columns: ['state'] },
    { columns: ['startDate'] },
  ]

  static async actionDisburse(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || !['signed', 'draft'].includes(a.state)) continue
      await (this as any).update(id, {
        state: 'disbursed',
        disbursementDate: a.disbursementDate || new Date(),
        disbursementAmount: a.disbursementAmount || a.principalAmount,
        outstandingBalance: a.outstandingBalance || a.principalAmount,
      })
      eventBus.emit('loan_agreement:disbursed', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} loan(s) disbursed`, type: 'success' as const }
  }

  static async actionMarkPaidOff(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'paid_off') continue
      await (this as any).update(id, { state: 'paid_off', actualEndDate: new Date(), outstandingBalance: 0 })
      eventBus.emit('loan_agreement:paid_off', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} loan(s) paid off`, type: 'success' as const }
  }

  static async actionWriteOff(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || ['paid_off', 'written_off', 'cancelled'].includes(a.state)) continue
      await (this as any).update(id, { state: 'written_off', actualEndDate: new Date() })
      eventBus.emit('loan_agreement:written_off', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} loan(s) written off`, type: 'danger' as const }
  }
}
