import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Succession plan — per critical role: who's the incumbent, what's
 * the risk if they leave, and the ranked list of successors with
 * readiness. The successor list is jsonb to keep this a single-read
 * record (typical succession plan has 2-5 successors).
 *
 * Bench depth metrics (totalSuccessors, readyNowCount, ready1yrCount)
 * are stored denormalised so the executive succession dashboard is a
 * single indexed query — no N joins per critical role.
 */
@Model({
  tableName: 'hr_succession_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SuccessionPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    name: { type: 'string', length: 300 },

    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    incumbentEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    payGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },

    isCriticalRole: { type: 'boolean', default: true },
    criticalityRationale: { type: 'text' },
    impactIfVacant: {
      type: 'enum',
      enumName: 'hr_succession_impact_enum',
      enum: ['catastrophic', 'high', 'medium', 'low'],
      default: 'high',
    },
    timeToHireExternalMonths: { type: 'integer' },

    incumbentRiskOfDeparture: {
      type: 'enum',
      enumName: 'hr_succession_incumbent_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent', 'planned_exit'],
      default: 'low',
    },
    incumbentPlannedExitDate: { type: 'date' },
    incumbentSurvivorAcrossRiskFactors: { type: 'jsonb' },

    successors: { type: 'jsonb' },
    totalSuccessors: { type: 'integer', default: 0 },
    readyNowCount: { type: 'integer', default: 0 },
    ready1YearCount: { type: 'integer', default: 0 },
    ready23YearsCount: { type: 'integer', default: 0 },
    benchHealth: {
      type: 'enum',
      enumName: 'hr_succession_bench_health_enum',
      enum: ['strong', 'adequate', 'thin', 'critical_gap', 'no_bench'],
      default: 'thin',
    },

    diversityOfBench: { type: 'jsonb' },
    externalCandidatePoolDescription: { type: 'text' },
    emergencyInterimSuccessorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    emergencyPlan: { type: 'text' },

    keyRetentionLevers: { type: 'text' },
    incumbentDevelopmentPlanInPlace: { type: 'boolean', default: false },

    lastReviewedDate: { type: 'date' },
    nextReviewDate: { type: 'date' },
    reviewerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_talent_review_cycles', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_succession_state_enum',
      enum: ['draft', 'active', 'in_review', 'transition_pending', 'transitioned', 'archived', 'cancelled'],
      default: 'active',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['jobPositionId'] },
    { columns: ['incumbentEmployeeId'] },
    { columns: ['benchHealth'] },
    { columns: ['state'] },
  ]

  static async actionMarkReviewed(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p) continue
      await (this as any).update(id, { lastReviewedDate: new Date() })
      eventBus.emit('succession_plan:reviewed', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} plan(s) marked reviewed`, type: 'info' as const }
  }
}
