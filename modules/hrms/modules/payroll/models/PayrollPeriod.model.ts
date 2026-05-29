import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Payroll period — the bounded interval (week / month / quarter /
 * year) within which payroll runs aggregate. Tax slabs, statutory
 * thresholds, and TDS / withholding all key off this. Distinct from
 * `hr_payroll_runs` (the execution); a period can hold multiple runs
 * (regular + supplementary + bonus + FNF).
 */
@Model({
  tableName: 'hr_payroll_periods',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PayrollPeriod extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    countryCode: { type: 'string', required: true, length: 5 },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    fiscalYear: { type: 'string', length: 30 },
    fiscalYearStart: { type: 'date' },
    fiscalYearEnd: { type: 'date' },
    taxYear: { type: 'string', length: 30 },

    periodKind: {
      type: 'enum',
      enumName: 'hr_payroll_period_kind_enum',
      enum: ['monthly', 'biweekly', 'weekly', 'semi_monthly', 'quarterly', 'annual'],
      default: 'monthly',
    },
    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },
    cutoffDate: { type: 'date' },
    payDate: { type: 'date' },

    sequence: { type: 'integer' },
    totalPeriodsInYear: { type: 'integer', default: 12 },
    isCurrent: { type: 'boolean', default: false },

    statutoryAnnualLeaveDays: { type: 'integer' },
    statutorySickLeaveDays: { type: 'integer' },
    statutoryHolidayCount: { type: 'integer' },
    statutoryMinWage: { type: 'decimal', precision: 18, scale: 2 },
    statutoryMaxSocialSecurityBase: { type: 'decimal', precision: 18, scale: 2 },
    statutoryPensionContributionPercent: { type: 'decimal', precision: 6, scale: 4 },
    statutoryEmployerSiPercent: { type: 'decimal', precision: 6, scale: 4 },
    statutoryEmployeeSiPercent: { type: 'decimal', precision: 6, scale: 4 },
    statutoryDataJson: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'hr_payroll_period_state_enum',
      enum: ['planned', 'open', 'closing', 'closed', 'reopened', 'archived'],
      default: 'planned',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode', 'periodStart'] },
    { columns: ['fiscalYear'] },
    { columns: ['state'] },
    { columns: ['isCurrent'] },
  ]

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'closed') continue
      await (this as any).update(id, { state: 'closed' })
      eventBus.emit('payroll_period:closed', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} period(s) closed`, type: 'success' as const }
  }
}
