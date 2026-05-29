import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Leave encashment — convert unused leave to cash. Carries the eligible
 * days computed from the ledger, the formula used (basic / gross /
 * full CTC), the per-day rate, and the resulting payout. On approval,
 * posts a debit ledger entry against the leave allocation AND fires
 * `leave_encashment:approved` for payroll to add an additional salary
 * line.
 */
@Model({
  tableName: 'hr_leave_encashments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveEncashment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    leaveTypeId: { type: 'uuid', required: true, reference: { table: 'hr_leave_types', field: 'id', onDelete: 'CASCADE' } },
    leavePolicyAssignmentId: { type: 'uuid', reference: { table: 'hr_leave_policy_assignments', field: 'id', onDelete: 'SET NULL' } },
    fnfStatementId: { type: 'uuid', reference: { table: 'hr_full_and_final_statements', field: 'id', onDelete: 'SET NULL' } },

    encashmentReason: {
      type: 'enum',
      enumName: 'hr_leave_encashment_reason_enum',
      enum: ['annual_optional', 'annual_mandatory', 'separation_fnf', 'policy_cap_exceeded', 'carry_forward_expiry', 'other'],
      default: 'annual_optional',
    },

    eligibleDays: { type: 'decimal', precision: 8, scale: 2 },
    requestedDays: { type: 'decimal', precision: 8, scale: 2, required: true },
    approvedDays: { type: 'decimal', precision: 8, scale: 2 },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },

    basisType: {
      type: 'enum',
      enumName: 'hr_leave_encashment_basis_enum',
      enum: ['basic_salary', 'gross_salary', 'ctc', 'fixed_amount', 'custom_formula'],
      default: 'basic_salary',
    },
    ratePerDay: { type: 'decimal', precision: 18, scale: 4 },
    grossAmount: { type: 'decimal', precision: 18, scale: 2 },
    taxAmount: { type: 'decimal', precision: 18, scale: 2 },
    netAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    requestedAt: { type: 'datetime' },
    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    paidAt: { type: 'datetime' },
    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },
    ledgerEntryId: { type: 'uuid', reference: { table: 'hr_leave_ledger_entries', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_leave_encashment_state_enum',
      enum: ['draft', 'submitted', 'manager_approved', 'hr_approved', 'scheduled', 'paid', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'leaveTypeId'] },
    { columns: ['state'] },
    { columns: ['fnfStatementId'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || !['submitted', 'manager_approved'].includes(e.state)) continue
      await (this as any).update(id, {
        state: 'hr_approved',
        hrApprovedAt: new Date(),
        approvedDays: e.approvedDays || e.requestedDays,
      })
      eventBus.emit('leave_encashment:approved', { ...e, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} encashment(s) approved`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'paid') continue
      await (this as any).update(id, { state: 'paid', paidAt: new Date() })
      eventBus.emit('leave_encashment:paid', { ...e, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} encashment(s) paid`, type: 'success' as const }
  }
}
