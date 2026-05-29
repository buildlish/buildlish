import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Full and Final settlement (FNF) — the exit settlement parent record.
 * Aggregates payables (final salary, leave encashment, gratuity, notice
 * pay refund) and receivables (advance recovery, asset return cost,
 * shortfall, training bond) into a single net-due figure.
 *
 * Improvement over ERPNext: their FNF has 3 separate child tables
 * (payables / receivables / assets). We collapse to one
 * `hr_full_and_final_lines` table with a `direction` enum
 * (payable / receivable) and a `lineKind` enum (salary, gratuity,
 * leave_encashment, asset_recovery, …). One join instead of three;
 * line-level reports pivot effortlessly.
 */
@Model({
  tableName: 'hr_full_and_final_statements',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FullAndFinalStatement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    onboardingPlanId: { type: 'uuid', reference: { table: 'hr_onboarding_plans', field: 'id', onDelete: 'SET NULL' } },
    exitInterviewId: { type: 'uuid', reference: { table: 'hr_exit_interviews', field: 'id', onDelete: 'SET NULL' } },

    separationType: {
      type: 'enum',
      enumName: 'hr_fnf_separation_type_enum',
      enum: ['voluntary_resignation', 'involuntary_termination', 'end_of_contract', 'retirement', 'redundancy', 'death', 'absconding', 'other'],
      required: true,
    },

    dateOfJoining: { type: 'date' },
    noticeStartDate: { type: 'date' },
    lastWorkingDate: { type: 'date' },
    relievingDate: { type: 'date' },
    transactionDate: { type: 'date', default: 'CURRENT_DATE' },
    settlementDueDate: { type: 'date' },

    serviceMonths: { type: 'integer' },
    serviceYears: { type: 'decimal', precision: 6, scale: 2 },

    payablesTotal: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    receivablesTotal: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    grossSettlement: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    taxWithheld: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    netSettlement: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    finalSalaryAmount: { type: 'decimal', precision: 18, scale: 2 },
    leaveEncashmentAmount: { type: 'decimal', precision: 18, scale: 2 },
    leaveEncashmentDays: { type: 'decimal', precision: 8, scale: 2 },
    gratuityAmount: { type: 'decimal', precision: 18, scale: 2 },
    noticePayAdjustment: { type: 'decimal', precision: 18, scale: 2 },
    advanceRecoveryAmount: { type: 'decimal', precision: 18, scale: 2 },
    loanOutstandingAmount: { type: 'decimal', precision: 18, scale: 2 },
    assetRecoveryAmount: { type: 'decimal', precision: 18, scale: 2 },
    trainingBondAmount: { type: 'decimal', precision: 18, scale: 2 },
    arrearsAmount: { type: 'decimal', precision: 18, scale: 2 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },
    bankTransferReference: { type: 'string', length: 200 },
    settledAt: { type: 'datetime' },
    paymentMethod: {
      type: 'enum',
      enumName: 'hr_fnf_payment_method_enum',
      enum: ['payroll', 'bank_transfer', 'cheque', 'cash', 'mixed'],
      default: 'bank_transfer',
    },

    hrApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    employeeAckAt: { type: 'datetime' },
    employeeAckSignatureUrl: { type: 'string', length: 500 },
    relievingLetterId: { type: 'uuid', reference: { table: 'hr_appointment_letters', field: 'id', onDelete: 'SET NULL' } },
    experienceLetterId: { type: 'uuid', reference: { table: 'hr_appointment_letters', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_fnf_state_enum',
      enum: ['draft', 'computed', 'pending_approval', 'approved', 'pending_payment', 'paid', 'partially_paid', 'on_hold', 'disputed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['state'] },
    { columns: ['lastWorkingDate'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || !['computed', 'pending_approval'].includes(s.state)) continue
      await (this as any).update(id, { state: 'approved', hrApprovedAt: new Date() })
      eventBus.emit('fnf:approved', { ...s, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} settlement(s) approved`, type: 'success' as const }
  }

  static async actionSettle(ids: string[]) {
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state === 'paid') continue
      await (this as any).update(id, { state: 'paid', settledAt: new Date() })
      eventBus.emit('fnf:settled', { ...s, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} settlement(s) paid`, type: 'success' as const }
  }
}
