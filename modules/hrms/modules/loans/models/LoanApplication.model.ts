import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Loan application — what an employee fills out. State machine carries
 * it from draft through HR and finance approval; on the final approval
 * step an `hr_loan_agreements` row is created and the schedule
 * generated. Rejected/withdrawn applications stay in the audit trail.
 */
@Model({
  tableName: 'hr_loan_applications',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LoanApplication extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    productId: { type: 'uuid', required: true, reference: { table: 'hr_loan_products', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    requestedAmount: { type: 'decimal', precision: 18, scale: 2, required: true },
    approvedAmount: { type: 'decimal', precision: 18, scale: 2 },
    purpose: { type: 'text' },
    purposeCategory: { type: 'string', length: 100 },

    requestedTenureMonths: { type: 'integer', required: true },
    approvedTenureMonths: { type: 'integer' },
    proposedStartDate: { type: 'date' },

    interestRate: { type: 'decimal', precision: 6, scale: 4 },
    interestType: {
      type: 'enum',
      enumName: 'hr_loan_app_interest_type_enum',
      enum: ['interest_free', 'flat', 'reducing_balance', 'subsidised', 'market_rate'],
    },

    monthlySalary: { type: 'decimal', precision: 18, scale: 2 },
    existingDeductions: { type: 'decimal', precision: 18, scale: 2 },
    proposedInstalment: { type: 'decimal', precision: 18, scale: 2 },
    netTakeHome: { type: 'decimal', precision: 18, scale: 2 },
    debtBurdenRatio: { type: 'decimal', precision: 6, scale: 2 },
    affordabilityScore: { type: 'decimal', precision: 5, scale: 2 },

    guarantor1EmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    guarantor2EmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    collateralDescription: { type: 'text' },
    documentsUrl: { type: 'jsonb' },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    ceoApprovedAt: { type: 'datetime' },
    approvalNotes: { type: 'text' },
    rejectionReason: { type: 'text' },

    agreementId: { type: 'uuid', reference: { table: 'hr_loan_agreements', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_loan_app_state_enum',
      enum: ['draft', 'submitted', 'manager_approved', 'hr_approved', 'finance_approved', 'ceo_approved', 'agreement_pending', 'agreement_signed', 'disbursed', 'rejected', 'withdrawn', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['productId'] },
    { columns: ['state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted' })
      eventBus.emit('loan_application:submitted', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} application(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a) continue
      const next: Record<string, string> = {
        submitted: 'manager_approved',
        manager_approved: 'hr_approved',
        hr_approved: 'finance_approved',
        finance_approved: 'ceo_approved',
      }
      if (!next[a.state]) continue
      await (this as any).update(id, { state: next[a.state] })
      eventBus.emit('loan_application:approval_step', { id, from: a.state, to: next[a.state] })
    }
    return { effect: 'reload' as const, message: `${ids.length} application(s) advanced`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || ['rejected', 'withdrawn', 'disbursed'].includes(a.state)) continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('loan_application:rejected', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} application(s) rejected`, type: 'warning' as const }
  }
}
