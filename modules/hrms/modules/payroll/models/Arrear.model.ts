import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Arrear — back-dated payroll correction. Most common case: salary
 * revision approved mid-month, employee already paid the old amount,
 * an arrear is posted to pay the difference in the next payroll run.
 *
 * Carries the original payroll period (what should have been paid),
 * the period in which the arrear is paid (correction run), and the
 * source revision that triggered it.
 */
@Model({
  tableName: 'hr_arrears',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Arrear extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    salaryComponentId: { type: 'uuid', reference: { table: 'hr_salary_components', field: 'id', onDelete: 'SET NULL' } },

    arrearKind: {
      type: 'enum',
      enumName: 'hr_arrear_kind_enum',
      enum: ['salary_revision_back_dated', 'promotion_back_dated', 'role_change_back_dated', 'allowance_correction', 'overtime_back_pay', 'underpayment_correction', 'collective_agreement', 'court_order', 'audit_finding', 'tax_correction', 'other'],
      required: true,
    },
    sourceSalaryRevisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },
    sourceTable: { type: 'string', length: 100 },
    sourceId: { type: 'uuid' },

    arrearFromDate: { type: 'date', required: true },
    arrearToDate: { type: 'date', required: true },
    arrearMonths: { type: 'decimal', precision: 6, scale: 2 },

    originalPaidAmount: { type: 'decimal', precision: 18, scale: 2 },
    revisedDueAmount: { type: 'decimal', precision: 18, scale: 2 },
    arrearAmount: { type: 'decimal', precision: 18, scale: 2, required: true },
    isPositive: { type: 'boolean', default: true },
    currencyCode: { type: 'string', length: 10 },

    paidInPayrollPeriodId: { type: 'uuid', reference: { table: 'hr_payroll_periods', field: 'id', onDelete: 'SET NULL' } },
    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },

    taxImpactAmount: { type: 'decimal', precision: 18, scale: 2 },
    statutoryImpactJson: { type: 'jsonb' },

    managerApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    employeeAckAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_arrear_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'scheduled', 'paid', 'recovered', 'cancelled', 'reversed'],
      default: 'draft',
      required: true,
    },
    reason: { type: 'text' },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'arrearFromDate'] },
    { columns: ['payrollRunId'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'pending_approval') continue
      await (this as any).update(id, { state: 'approved' })
      eventBus.emit('arrear:approved', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} arrear(s) approved`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'paid') continue
      await (this as any).update(id, { state: 'paid' })
      eventBus.emit('arrear:paid', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} arrear(s) paid`, type: 'success' as const }
  }
}
