import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Salary advance — a short-cycle advance against an upcoming paycheck.
 * Kept distinct from formal loans because the recovery is always a
 * single deduction (or up to a small N) from the next payroll run, the
 * approval flow is lighter, and there's usually no interest.
 */
@Model({
  tableName: 'hr_salary_advances',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalaryAdvance extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    requestDate: { type: 'date' },
    requestedAmount: { type: 'decimal', precision: 18, scale: 2, required: true },
    approvedAmount: { type: 'decimal', precision: 18, scale: 2 },
    reason: { type: 'text' },
    advanceType: {
      type: 'enum',
      enumName: 'hr_salary_advance_type_enum',
      enum: ['regular', 'emergency', 'travel', 'medical', 'festival', 'other'],
      default: 'regular',
    },

    recoveryStartMonth: { type: 'date' },
    recoveryInstalments: { type: 'integer', default: 1 },
    instalmentAmount: { type: 'decimal', precision: 18, scale: 2 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    rejectedReason: { type: 'string', length: 300 },

    paidAt: { type: 'datetime' },
    paymentMethod: {
      type: 'enum',
      enumName: 'hr_salary_advance_payment_method_enum',
      enum: ['bank_transfer', 'cheque', 'cash', 'next_payroll'],
      default: 'bank_transfer',
    },
    paymentReference: { type: 'string', length: 200 },

    recoveredAmount: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    outstandingAmount: { type: 'decimal', precision: 18, scale: 2 },
    lastRecoveryRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_salary_advance_state_enum',
      enum: ['draft', 'submitted', 'approved', 'paid', 'recovering', 'recovered', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'requestDate'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'submitted') continue
      await (this as any).update(id, { state: 'approved', approvedAt: new Date(), approvedAmount: a.approvedAmount || a.requestedAmount })
      eventBus.emit('salary_advance:approved', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} advance(s) approved`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'approved') continue
      await (this as any).update(id, { state: 'paid', paidAt: new Date(), outstandingAmount: a.approvedAmount })
      eventBus.emit('salary_advance:paid', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} advance(s) paid`, type: 'success' as const }
  }
}
