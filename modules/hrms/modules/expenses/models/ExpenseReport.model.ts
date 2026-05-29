import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Expense report — the envelope an employee submits for a trip, a
 * project, or a calendar period. Rolls up totals from
 * `hr_expense_lines`, drives the multi-level approval flow, and links
 * to the payroll run / bank transfer that paid it out.
 */
@Model({
  tableName: 'hr_expense_reports',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpenseReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    reportType: {
      type: 'enum',
      enumName: 'hr_expense_report_type_enum',
      enum: ['general', 'business_travel', 'client_visit', 'training', 'relocation', 'monthly_claim', 'reimbursement_only', 'other'],
      default: 'general',
    },
    purpose: { type: 'text' },

    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    travelStart: { type: 'date' },
    travelEnd: { type: 'date' },
    destination: { type: 'string', length: 200 },

    projectCode: { type: 'string', length: 100 },
    clientCode: { type: 'string', length: 100 },
    costCenterCode: { type: 'string', length: 60 },
    billable: { type: 'boolean', default: false },

    lineCount: { type: 'integer', default: 0 },
    totalAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    reimbursableAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    nonReimbursableAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    advanceAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    netDueAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    approvedAmount: { type: 'decimal', precision: 18, scale: 2 },
    rejectedAmount: { type: 'decimal', precision: 18, scale: 2 },
    policyViolationCount: { type: 'integer', default: 0 },
    receiptMissingCount: { type: 'integer', default: 0 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    submittedAt: { type: 'datetime' },
    managerApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    rejectedReason: { type: 'text' },

    reimbursementMethod: {
      type: 'enum',
      enumName: 'hr_expense_report_reimburse_method_enum',
      enum: ['payroll', 'bank_transfer', 'cheque', 'cash', 'credit_card_pay', 'company_card'],
      default: 'payroll',
    },
    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },
    paidAt: { type: 'datetime' },
    paymentReference: { type: 'string', length: 200 },

    state: {
      type: 'enum',
      enumName: 'hr_expense_report_state_enum',
      enum: ['draft', 'submitted', 'manager_approved', 'finance_approved', 'approved', 'scheduled', 'paid', 'partially_paid', 'rejected', 'returned', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'periodStart'] },
    { columns: ['managerId'] },
    { columns: ['state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('expense_report:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} report(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      const next: Record<string, string> = {
        submitted: 'manager_approved',
        manager_approved: 'finance_approved',
        finance_approved: 'approved',
      }
      if (!next[r.state]) continue
      const stamps: any = { state: next[r.state] }
      if (r.state === 'submitted') stamps.managerApprovedAt = new Date()
      if (r.state === 'manager_approved') stamps.financeApprovedAt = new Date()
      if (r.state === 'finance_approved') stamps.approvedAmount = r.reimbursableAmount
      await (this as any).update(id, stamps)
      eventBus.emit('expense_report:approved', { id, from: r.state, to: next[r.state] })
    }
    return { effect: 'reload' as const, message: `${ids.length} report(s) advanced`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || ['rejected', 'paid', 'cancelled'].includes(r.state)) continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('expense_report:rejected', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} report(s) rejected`, type: 'warning' as const }
  }

  static async actionReturn(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || ['draft', 'paid', 'cancelled'].includes(r.state)) continue
      await (this as any).update(id, { state: 'returned' })
      eventBus.emit('expense_report:returned', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} report(s) returned for revision`, type: 'warning' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'approved') continue
      await (this as any).update(id, { state: 'paid', paidAt: new Date() })
      eventBus.emit('expense_report:paid', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} report(s) marked paid`, type: 'success' as const }
  }
}
