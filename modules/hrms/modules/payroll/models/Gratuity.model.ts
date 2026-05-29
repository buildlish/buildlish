import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Gratuity — per-employee accrual + payout record. Stores the
 * computed eligible amount, the rule applied, the FNF link when paid
 * out on separation, and the period-end snapshot for the books.
 */
@Model({
  tableName: 'hr_gratuities',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Gratuity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    ruleId: { type: 'uuid', reference: { table: 'hr_gratuity_rules', field: 'id', onDelete: 'SET NULL' } },
    payrollPeriodId: { type: 'uuid', reference: { table: 'hr_payroll_periods', field: 'id', onDelete: 'SET NULL' } },
    fnfStatementId: { type: 'uuid', reference: { table: 'hr_full_and_final_statements', field: 'id', onDelete: 'SET NULL' } },

    eventKind: {
      type: 'enum',
      enumName: 'hr_gratuity_event_enum',
      enum: ['monthly_accrual', 'annual_accrual', 'voluntary_resignation', 'termination', 'retirement', 'death', 'end_of_contract', 'redundancy', 'transfer_in_settlement', 'transfer_out_settlement', 'correction'],
      required: true,
    },

    asOfDate: { type: 'date', required: true },
    dateOfJoining: { type: 'date' },
    lastWorkingDate: { type: 'date' },
    serviceYears: { type: 'decimal', precision: 6, scale: 2 },
    serviceMonths: { type: 'integer' },
    serviceDays: { type: 'integer' },

    basisSalary: { type: 'decimal', precision: 18, scale: 2 },
    basisFormulaUsed: { type: 'string', length: 300 },
    eligibleDays: { type: 'decimal', precision: 8, scale: 2 },

    grossAmount: { type: 'decimal', precision: 18, scale: 2 },
    cappedAmount: { type: 'decimal', precision: 18, scale: 2 },
    taxExemptAmount: { type: 'decimal', precision: 18, scale: 2 },
    taxableAmount: { type: 'decimal', precision: 18, scale: 2 },
    taxWithheld: { type: 'decimal', precision: 18, scale: 2 },
    netAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    accruedToLiability: { type: 'decimal', precision: 18, scale: 2 },
    accruedThisPeriod: { type: 'decimal', precision: 18, scale: 2 },
    previousAccruedBalance: { type: 'decimal', precision: 18, scale: 2 },

    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    paidAt: { type: 'datetime' },
    paymentMethod: {
      type: 'enum',
      enumName: 'hr_gratuity_payment_method_enum',
      enum: ['payroll', 'bank_transfer', 'cheque', 'cash', 'pension_fund', 'sanduq_ksa', 'gratuity_fund'],
    },

    isForfeitable: { type: 'boolean', default: false },
    forfeitedAmount: { type: 'decimal', precision: 18, scale: 2 },
    forfeitureReason: { type: 'string', length: 300 },

    state: {
      type: 'enum',
      enumName: 'hr_gratuity_state_enum',
      enum: ['accrued', 'finalised', 'pending_payment', 'paid', 'partially_paid', 'forfeited', 'cancelled', 'archived'],
      default: 'accrued',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'asOfDate'] },
    { columns: ['fnfStatementId'] },
    { columns: ['payrollPeriodId'] },
    { columns: ['state'] },
    { columns: ['eventKind'] },
  ]

  static async actionFinalise(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state !== 'accrued') continue
      await (this as any).update(id, { state: 'finalised' })
      eventBus.emit('gratuity:finalised', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} gratuity(ies) finalised`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state === 'paid') continue
      await (this as any).update(id, { state: 'paid', paidAt: new Date() })
      eventBus.emit('gratuity:paid', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} gratuity(ies) paid`, type: 'success' as const }
  }
}
