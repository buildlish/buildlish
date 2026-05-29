import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Employee competency — per-employee per-competency assessment. Three
 * scores are first-class because they answer different questions:
 *   - `expectedLevel`: what the role requires (from job/grade)
 *   - `selfAssessedLevel`: employee's own view
 *   - `managerAssessedLevel`: manager's view
 *   - `finalLevel`: calibrated outcome
 * The gap = expected - final powers the skills-gap dashboard.
 *
 * `verifiedBy*` columns let HR distinguish self-reported skill from
 * appraisal-verified skill from course-completion-verified skill —
 * critical for an honest skills graph.
 */
@Model({
  tableName: 'hr_employee_competencies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeCompetency extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    competencyId: { type: 'uuid', required: true, reference: { table: 'hr_competency_frameworks', field: 'id', onDelete: 'CASCADE' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_talent_review_cycles', field: 'id', onDelete: 'SET NULL' } },
    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },

    expectedLevel: { type: 'integer' },
    selfAssessedLevel: { type: 'integer' },
    managerAssessedLevel: { type: 'integer' },
    peerAssessedLevel: { type: 'integer' },
    finalLevel: { type: 'integer' },
    finalScore: { type: 'decimal', precision: 5, scale: 2 },

    gapLevels: { type: 'integer' },
    isMet: { type: 'boolean' },
    isStrength: { type: 'boolean', default: false },
    isDevelopmentArea: { type: 'boolean', default: false },

    evidence: { type: 'text' },
    selfRationale: { type: 'text' },
    managerRationale: { type: 'text' },
    peerRationale: { type: 'text' },

    verifiedByAppraisal: { type: 'boolean', default: false },
    verifiedByCourse: { type: 'boolean', default: false },
    verifiedByCertification: { type: 'boolean', default: false },
    verifiedByPeerReview: { type: 'boolean', default: false },
    verifiedByCustomerFeedback: { type: 'boolean', default: false },
    verifiedSources: { type: 'jsonb' },

    lastAssessedAt: { type: 'datetime' },
    nextAssessmentDueDate: { type: 'date' },
    developmentPlanId: { type: 'uuid', reference: { table: 'hr_development_goals', field: 'id', onDelete: 'SET NULL' } },
    relatedLearningEnrollmentIds: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'hr_employee_competency_state_enum',
      enum: ['draft', 'self_assessment', 'manager_review', 'calibrated', 'shared', 'in_development', 'achieved'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'competencyId'] },
    { columns: ['jobPositionId'] },
    { columns: ['isMet'] },
    { columns: ['cycleId'] },
  ]

  static async actionMarkCalibrated(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'calibrated') continue
      const gap = (c.expectedLevel ?? 0) - (c.finalLevel ?? 0)
      await (this as any).update(id, {
        state: 'calibrated',
        gapLevels: gap,
        isMet: gap <= 0,
        isStrength: gap < 0,
        isDevelopmentArea: gap > 0,
      })
      eventBus.emit('employee_competency:calibrated', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} competency(ies) calibrated`, type: 'success' as const }
  }
}
