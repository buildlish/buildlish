import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Payroll Run — a batch of payslips for a pay period.
 *
 *   draft → computed → verified → paid → posted (to GL)
 *                                     ↘ cancelled
 *
 * Listening: when state→paid, the accounting posting engine emits a
 * journal entry per payslip line based on the component's debit/credit
 * account codes.
 */
@Model({
  tableName: 'hr_payroll_runs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PayrollRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200, unique: true },   // PAY/2026/05
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    // Period
    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },
    payDate: { type: 'date' },

    runType: {
      type: 'enum',
      enumName: 'hr_payroll_run_type_enum',
      enum: ['regular', 'bonus', 'adjustment', 'final_settlement'],
      default: 'regular',
    },

    // Aggregates (refreshed when payslips are computed)
    employeeCount: { type: 'integer', default: 0 },
    totalGross: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalDeductions: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalTax: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalNet: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalEmployerContrib: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_payroll_run_state_enum',
      enum: ['draft', 'computed', 'verified', 'paid', 'posted', 'cancelled'],
      default: 'draft',
      required: true,
    },
    computedAt: { type: 'datetime' },
    verifiedAt: { type: 'datetime' },
    paidAt: { type: 'datetime' },
    postedAt: { type: 'datetime' },
    verifierId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['periodStart'] },
    { columns: ['state'] },
  ]

  // ─── Workflow actions ───────────────────────────────────────────────

  static async actionCompute(ids: string[]) {
    // Invoke PayrollEngine.computeRun() for each selected run. The
    // engine walks every draft/computed payslip on the run, computes
    // them, then refreshes the run's aggregate totals.
    const { PayrollEngine } = await import('../services/PayrollEngine.js')
    let totalComputed = 0
    let totalFailed = 0
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      const res = await PayrollEngine.computeRun(id).catch((e: any) => ({
        runId: id, total: 0, succeeded: 0, failed: 0, results: [], error: e?.message,
      }))
      totalComputed += (res as any).succeeded || 0
      totalFailed += (res as any).failed || 0
      eventBus.emit('payroll_run:compute_requested', { id, ...r, result: res })
    }
    const type: 'success' | 'warning' = totalFailed ? 'warning' : 'success'
    return {
      effect: 'reload' as const,
      message: `${totalComputed} payslip(s) computed across ${ids.length} run(s)${
        totalFailed ? `, ${totalFailed} failed` : ''
      }`,
      type,
    }
  }

  static async actionVerify(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'computed') continue
      await (this as any).update(id, { state: 'verified', verifiedAt: now })
      eventBus.emit('payroll_run:verified', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} run(s) verified`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'verified') continue
      await (this as any).update(id, { state: 'paid', paidAt: now })
      eventBus.emit('payroll_run:paid', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} run(s) marked paid`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('payroll_run:cancelled', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} run(s) cancelled`, type: 'warning' as const }
  }
}
