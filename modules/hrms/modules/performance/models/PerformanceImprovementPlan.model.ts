import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Performance Improvement Plan (PIP) — formal structured plan triggered
 * when an employee is rated "unsatisfactory" or "partial" in appraisal.
 * Closes the gap our previous performance module had: appraisal could
 * flag `pipRecommended=true` but there was no flow to run one.
 *
 * Carries weekly milestones (jsonb checklist), the success criteria,
 * the consequence of failure, and the legal-checkpoint dates. State
 * machine: drafted → active → in_review → succeeded / failed →
 * separation_initiated.
 */
@Model({
  tableName: 'hr_performance_improvement_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PerformanceImprovementPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    skipManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    triggeringAppraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },
    triggeringIssue: { type: 'text' },
    triggerKind: {
      type: 'enum',
      enumName: 'hr_pip_trigger_kind_enum',
      enum: ['appraisal_outcome', 'sustained_underperformance', 'behavioural', 'specific_incident', 'attendance', 'compliance_breach', 'mixed'],
      default: 'appraisal_outcome',
    },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },
    durationWeeks: { type: 'integer' },
    expectedOutcome: { type: 'text' },

    objectives: { type: 'jsonb' },
    successCriteria: { type: 'text' },
    failureConsequence: {
      type: 'enum',
      enumName: 'hr_pip_failure_consequence_enum',
      enum: ['termination', 'demotion', 'role_change', 'extended_pip', 'further_review', 'compensation_freeze', 'other'],
      default: 'termination',
    },
    failureConsequenceDetail: { type: 'text' },

    weeklyMilestones: { type: 'jsonb' },
    checkInFrequency: {
      type: 'enum',
      enumName: 'hr_pip_checkin_freq_enum',
      enum: ['weekly', 'biweekly', 'monthly', 'twice_weekly'],
      default: 'weekly',
    },
    nextCheckInDate: { type: 'date' },
    checkInsHeld: { type: 'integer', default: 0 },
    checkInsMissed: { type: 'integer', default: 0 },

    supportProvided: { type: 'text' },
    coachingProvided: { type: 'boolean', default: false },
    coachEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    trainingProvided: { type: 'text' },
    mentorAssignedEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    midPointReviewDate: { type: 'date' },
    midPointAssessment: { type: 'text' },
    midPointTrend: {
      type: 'enum',
      enumName: 'hr_pip_midpoint_trend_enum',
      enum: ['strong_improvement', 'improvement', 'no_change', 'regression', 'severe_regression'],
    },

    finalReviewDate: { type: 'date' },
    finalAssessment: { type: 'text' },
    finalOutcome: {
      type: 'enum',
      enumName: 'hr_pip_final_outcome_enum',
      enum: ['successful', 'partially_successful', 'unsuccessful', 'extended', 'cancelled_external', 'employee_resigned'],
    },

    employeeAcknowledgedAt: { type: 'datetime' },
    employeeSignatureUrl: { type: 'string', length: 500 },
    employeeRebuttal: { type: 'text' },

    legalReviewedAt: { type: 'datetime' },
    legalReviewerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    legalReviewNote: { type: 'text' },

    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    learningEnrollmentIds: { type: 'jsonb' },
    relatedDevelopmentGoalIds: { type: 'jsonb' },

    salaryFrozen: { type: 'boolean', default: true },
    promotionEligibilityRestored: { type: 'boolean', default: false },
    bonusEligibility: {
      type: 'enum',
      enumName: 'hr_pip_bonus_eligibility_enum',
      enum: ['full', 'pro_rated', 'none', 'success_only'],
      default: 'none',
    },

    state: {
      type: 'enum',
      enumName: 'hr_pip_state_enum',
      enum: ['draft', 'pending_employee_ack', 'active', 'in_mid_review', 'in_final_review', 'extended', 'succeeded', 'failed', 'cancelled', 'separation_initiated', 'closed'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'startDate'] },
    { columns: ['managerEmployeeId'] },
    { columns: ['state'] },
    { columns: ['endDate'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || !['draft', 'pending_employee_ack'].includes(p.state)) continue
      await (this as any).update(id, { state: 'active' })
      eventBus.emit('pip:activated', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} PIP(s) activated`, type: 'info' as const }
  }

  static async actionMarkSucceeded(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'succeeded') continue
      await (this as any).update(id, { state: 'succeeded', finalOutcome: 'successful', finalReviewDate: new Date() })
      eventBus.emit('pip:succeeded', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} PIP(s) successful`, type: 'success' as const }
  }

  static async actionMarkFailed(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'failed') continue
      await (this as any).update(id, { state: 'failed', finalOutcome: 'unsuccessful', finalReviewDate: new Date() })
      eventBus.emit('pip:failed', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} PIP(s) failed`, type: 'danger' as const }
  }
}
