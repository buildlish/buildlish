import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Salary revision — append-only history of every compensation change
 * an employee has. Each row is what the new salary IS (not a delta) so
 * point-in-time queries are a simple "latest before X" lookup.
 *
 * Sources: hire, annual_increment, promotion, market_adjustment,
 * counter_offer, demotion, role_change, correction, off_cycle.
 */
@Model({
  tableName: 'hr_salary_revisions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalaryRevision extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    contractId: { type: 'uuid', reference: { table: 'hr_employment_contracts', field: 'id', onDelete: 'SET NULL' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_increment_cycles', field: 'id', onDelete: 'SET NULL' } },
    proposalId: { type: 'uuid', reference: { table: 'hr_increment_proposals', field: 'id', onDelete: 'SET NULL' } },

    effectiveDate: { type: 'date', required: true },
    revisionType: {
      type: 'enum',
      enumName: 'hr_salary_revision_type_enum',
      enum: ['hire', 'annual_increment', 'mid_year', 'promotion', 'role_change', 'market_adjustment', 'counter_offer', 'demotion', 'correction', 'off_cycle'],
      required: true,
    },
    reason: { type: 'string', length: 300 },

    previousBase: { type: 'decimal', precision: 18, scale: 2 },
    newBase: { type: 'decimal', precision: 18, scale: 2, required: true },
    deltaBase: { type: 'decimal', precision: 18, scale: 2 },
    incrementPercent: { type: 'decimal', precision: 6, scale: 2 },

    previousVariable: { type: 'decimal', precision: 18, scale: 2 },
    newVariable: { type: 'decimal', precision: 18, scale: 2 },
    variablePercent: { type: 'decimal', precision: 5, scale: 2 },

    previousTotalCash: { type: 'decimal', precision: 18, scale: 2 },
    newTotalCash: { type: 'decimal', precision: 18, scale: 2 },

    currencyCode: { type: 'string', length: 10, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    payFrequency: {
      type: 'enum',
      enumName: 'hr_salary_revision_pay_frequency_enum',
      enum: ['hourly', 'weekly', 'biweekly', 'semi_monthly', 'monthly', 'annual'],
      default: 'monthly',
    },

    previousPayGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    newPayGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    previousJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    newJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },

    bandComparatio: { type: 'decimal', precision: 6, scale: 2 },
    bandPenetration: { type: 'decimal', precision: 6, scale: 2 },

    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    letterUrl: { type: 'string', length: 500 },

    state: {
      type: 'enum',
      enumName: 'hr_salary_revision_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'communicated', 'effective', 'reverted', 'cancelled'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['employeeId', 'effectiveDate'] },
    { columns: ['revisionType'] },
    { columns: ['cycleId'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'pending_approval') continue
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('salary_revision:approved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} revision(s) approved`, type: 'success' as const }
  }

  static async actionMarkEffective(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || !['approved', 'communicated'].includes(r.state)) continue
      await (this as any).update(id, { state: 'effective' })
      eventBus.emit('salary_revision:effective', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} revision(s) effective`, type: 'success' as const }
  }
}
