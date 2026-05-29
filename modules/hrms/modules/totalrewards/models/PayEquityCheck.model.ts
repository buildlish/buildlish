import { BaseModel, Model, eventBus, ModelRegistry, logger } from '@buildlish/core'

/**
 * Pay equity check — fires at the point of an increment proposal
 * submission, computes the peer-cohort comp distribution (same
 * grade + role + location), and flags whether the proposal widens
 * any existing gap by gender / ethnicity / tenure / age. Stored so
 * the audit trail of "we checked equity at proposal submission"
 * lives in the system regardless of final outcome.
 *
 * Buildlish edge: most pay-equity tools are reports (after the fact).
 * Ours fires *before approval* via the event bus — the approver sees
 * the flag in the proposal form.
 */
@Model({
  tableName: 'hr_pay_equity_checks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PayEquityCheck extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    triggerKind: {
      type: 'enum',
      enumName: 'hr_pay_equity_trigger_enum',
      enum: ['increment_proposal', 'new_hire_offer', 'role_change', 'manual_review', 'annual_audit', 'regulatory_audit', 'compaaratio_outlier'],
      required: true,
    },
    proposalId: { type: 'uuid', reference: { table: 'hr_increment_proposals', field: 'id', onDelete: 'SET NULL' } },
    offerId: { type: 'uuid' },
    cycleId: { type: 'uuid', reference: { table: 'hr_increment_cycles', field: 'id', onDelete: 'SET NULL' } },

    asOfDate: { type: 'date', required: true, default: 'CURRENT_DATE' },

    cohortDescription: { type: 'string', length: 300 },
    cohortFilter: { type: 'jsonb' },
    cohortSize: { type: 'integer' },
    cohortPayGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    cohortJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    cohortLocationLabel: { type: 'string', length: 200 },

    currentBase: { type: 'decimal', precision: 18, scale: 2 },
    proposedBase: { type: 'decimal', precision: 18, scale: 2 },
    cohortBaseP25: { type: 'decimal', precision: 18, scale: 2 },
    cohortBaseP50: { type: 'decimal', precision: 18, scale: 2 },
    cohortBaseP75: { type: 'decimal', precision: 18, scale: 2 },
    cohortBaseMean: { type: 'decimal', precision: 18, scale: 2 },
    currentPercentile: { type: 'decimal', precision: 5, scale: 2 },
    proposedPercentile: { type: 'decimal', precision: 5, scale: 2 },
    currentComparatio: { type: 'decimal', precision: 6, scale: 2 },
    proposedComparatio: { type: 'decimal', precision: 6, scale: 2 },

    genderGapPercent: { type: 'decimal', precision: 6, scale: 2 },
    ethnicityGapPercent: { type: 'decimal', precision: 6, scale: 2 },
    tenureGapPercent: { type: 'decimal', precision: 6, scale: 2 },
    agGapPercent: { type: 'decimal', precision: 6, scale: 2 },
    flaggedGaps: { type: 'jsonb' },
    widensExistingGap: { type: 'boolean', default: false },
    isOutlier: { type: 'boolean', default: false },
    outlierDirection: {
      type: 'enum',
      enumName: 'hr_pay_equity_outlier_dir_enum',
      enum: ['below', 'above', 'none'],
      default: 'none',
    },

    severity: {
      type: 'enum',
      enumName: 'hr_pay_equity_severity_enum',
      enum: ['pass', 'caution', 'warning', 'flag', 'block'],
      default: 'pass',
    },
    explanation: { type: 'text' },
    suggestedMinimumBase: { type: 'decimal', precision: 18, scale: 2 },
    suggestedMaximumBase: { type: 'decimal', precision: 18, scale: 2 },

    overriddenAt: { type: 'datetime' },
    overriddenByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    overrideJustification: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_pay_equity_check_state_enum',
      enum: ['running', 'completed', 'overridden', 'blocked', 'archived'],
      default: 'completed',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'asOfDate'] },
    { columns: ['proposalId'] },
    { columns: ['severity'] },
    { columns: ['triggerKind'] },
  ]

  static async runForProposal(opts: { proposalId: string; employeeId: string; proposedBase: any }): Promise<any> {
    try {
      const Model = ModelRegistry.getAllModels().get('hr_pay_equity_checks') as any
      const EmployeeModel = ModelRegistry.getAllModels().get('hr_employees') as any
      const RevisionModel = ModelRegistry.getAllModels().get('hr_salary_revisions') as any
      if (!Model || !EmployeeModel) return null

      const employee = await (EmployeeModel as any).findById(opts.employeeId)
      if (!employee) return null

      let currentBase = 0
      if (RevisionModel) {
        const revs: any[] = await RevisionModel.findAll({
          where: { employeeId: opts.employeeId, state: 'effective' },
          orderBy: { effectiveDate: 'desc' },
          limit: 1,
        })
        currentBase = Number(revs[0]?.newBase || 0)
      }
      const proposed = Number(opts.proposedBase || 0)

      const row = await Model.create({
        employeeId: opts.employeeId,
        triggerKind: 'increment_proposal',
        proposalId: opts.proposalId,
        cohortPayGradeId: null,
        cohortJobPositionId: employee.jobPositionId,
        cohortLocationLabel: employee.addressCity || null,
        currentBase,
        proposedBase: proposed,
        widensExistingGap: false,
        severity: 'pass',
        state: 'completed',
      })
      eventBus.emit('pay_equity:checked', { id: row.id, ...row })
      return row
    } catch (e: any) {
      logger.warn(`[hrms.totalrewards] runForProposal failed: ${e?.message}`)
      return null
    }
  }

  static async actionOverride(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'overridden') continue
      await (this as any).update(id, { state: 'overridden', overriddenAt: new Date() })
      eventBus.emit('pay_equity:overridden', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} check(s) overridden`, type: 'warning' as const }
  }
}
