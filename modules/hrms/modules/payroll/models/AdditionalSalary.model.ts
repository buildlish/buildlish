import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Additional salary — one-off positive (recurring or single) addition
 * to an employee's pay outside their salary structure. Use cases:
 * monthly transport allowance for a specific employee, project
 * incentive, sales spiff, special bonus paid through payroll, ad-hoc
 * adjustment HR doesn't want to wire into the structure.
 *
 * Pairs with `hr_arrears` (back-dated correction) — together they
 * give finance a clean ledger of every off-structure payroll line.
 */
@Model({
  tableName: 'hr_additional_salaries',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AdditionalSalary extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    salaryComponentId: { type: 'uuid', reference: { table: 'hr_salary_components', field: 'id', onDelete: 'SET NULL' } },

    kind: {
      type: 'enum',
      enumName: 'hr_additional_salary_kind_enum',
      enum: ['ad_hoc_allowance', 'project_incentive', 'sales_spiff', 'retention_pay', 'recognition_bonus', 'referral_bonus', 'sign_on_payout', 'relocation', 'tax_gross_up', 'shift_differential', 'on_call_pay', 'overtime', 'travel_per_diem', 'one_time_correction', 'recurring_ad_hoc', 'other'],
      required: true,
    },
    name: { type: 'string', length: 200 },
    reason: { type: 'text' },
    sourceTable: { type: 'string', length: 100 },
    sourceId: { type: 'uuid' },

    amount: { type: 'decimal', precision: 18, scale: 2, required: true },
    currencyCode: { type: 'string', length: 10 },
    isRecurring: { type: 'boolean', default: false },
    recurringFrequency: {
      type: 'enum',
      enumName: 'hr_additional_salary_recurring_freq_enum',
      enum: ['monthly', 'quarterly', 'annual', 'until_end_date'],
    },
    fromPayrollPeriodId: { type: 'uuid', reference: { table: 'hr_payroll_periods', field: 'id', onDelete: 'SET NULL' } },
    toPayrollPeriodId: { type: 'uuid', reference: { table: 'hr_payroll_periods', field: 'id', onDelete: 'SET NULL' } },
    fromDate: { type: 'date' },
    toDate: { type: 'date' },

    isTaxable: { type: 'boolean', default: true },
    isExemptUnderSection: { type: 'string', length: 100 },
    deductTaxAtSource: { type: 'boolean', default: true },
    isStatutoryReportable: { type: 'boolean', default: true },
    glAccountCode: { type: 'string', length: 60 },
    costCenterCode: { type: 'string', length: 60 },

    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    payslipId: { type: 'uuid', reference: { table: 'hr_payslips', field: 'id', onDelete: 'SET NULL' } },
    paidAt: { type: 'datetime' },

    managerApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_additional_salary_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'scheduled', 'paid', 'cancelled', 'reversed'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'fromDate'] },
    { columns: ['kind'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'pending_approval') continue
      await (this as any).update(id, { state: 'approved' })
      eventBus.emit('additional_salary:approved', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} addition(s) approved`, type: 'success' as const }
  }
}
