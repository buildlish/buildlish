import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Payslip — one employee × one pay period.
 *
 * Snapshots the SalaryStructure id and currency at compute time so the
 * payslip remains reproducible even if the underlying structure changes
 * months later.
 */
@Model({
  tableName: 'hr_payslips',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Payslip extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200, unique: true },   // SLIP/2026/05/EMP-0001

    runId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'RESTRICT' },
    },
    contractId: { type: 'uuid', reference: { table: 'hr_employment_contracts', field: 'id', onDelete: 'SET NULL' } },
    structureId: { type: 'uuid', reference: { table: 'hr_salary_structures', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Period
    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },
    payDate: { type: 'date' },

    // Worked / leave snapshot (drives prorating)
    workedDays: { type: 'decimal', precision: 6, scale: 2, default: '0' },
    workedHours: { type: 'decimal', precision: 8, scale: 2, default: '0' },
    leaveDays: { type: 'decimal', precision: 6, scale: 2, default: '0' },
    unpaidLeaveDays: { type: 'decimal', precision: 6, scale: 2, default: '0' },
    overtimeHours: { type: 'decimal', precision: 8, scale: 2, default: '0' },
    publicHolidayDays: { type: 'decimal', precision: 6, scale: 2, default: '0' },

    // Totals
    grossAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    taxableAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    deductionsAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    netAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    employerContribAmount: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Payment
    paymentMethod: {
      type: 'enum',
      enumName: 'hr_payslip_payment_method_enum',
      enum: ['bank_transfer', 'cash', 'cheque', 'wallet', 'other'],
      default: 'bank_transfer',
    },
    bankAccountIban: { type: 'string', length: 60 },
    paymentReference: { type: 'string', length: 100 },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'hr_payslip_state_enum',
      enum: ['draft', 'computed', 'verified', 'paid', 'cancelled'],
      default: 'draft',
      required: true,
    },
    computedAt: { type: 'datetime' },
    paidAt: { type: 'datetime' },

    pdfUrl: { type: 'string', length: 500 },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['runId'] },
    { columns: ['employeeId', 'periodStart'] },
    { columns: ['state'] },
  ]

  static async actionCompute(ids: string[]) {
    // Invoke PayrollEngine inline. The engine walks the salary
    // structure + tax slabs and writes Payslip totals + lines.
    // We still emit the legacy `payslip:compute_requested` event so
    // any existing subscribers (analytics, notifications) keep firing,
    // but the actual work happens here, not in a downstream listener.
    const { PayrollEngine } = await import('../services/PayrollEngine.js')
    let succeeded = 0
    let failed = 0
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p) continue
      const result = await PayrollEngine.compute(id).catch((e: any) => ({
        state: 'failed' as const,
        error: e?.message || String(e),
      }))
      if ((result as any).state === 'computed') succeeded++
      else failed++
      eventBus.emit('payslip:compute_requested', { id, ...p, result })
    }
    const type: 'success' | 'warning' = failed ? 'warning' : 'success'
    return {
      effect: 'reload' as const,
      message: `${succeeded} payslip(s) computed${failed ? `, ${failed} failed` : ''}`,
      type,
    }
  }

  static async actionMarkPaid(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || !['computed', 'verified'].includes(p.state)) continue
      await (this as any).update(id, { state: 'paid', paidAt: now })
      eventBus.emit('payslip:paid', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} payslip(s) paid`, type: 'success' as const }
  }
}
