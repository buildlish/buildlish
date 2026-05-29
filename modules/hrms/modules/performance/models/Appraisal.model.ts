import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Appraisal — the formal performance review record for one employee
 * in one cycle. Carries self/manager/skip-level/HR ratings, the
 * calibrated final outcome, and salary/promotion recommendations.
 *
 * State machine:
 *   draft → self_review → manager_review → skip_review → calibration
 *         → ready_to_share → shared → acknowledged → closed
 */
@Model({
  tableName: 'hr_appraisals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Appraisal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 60, unique: true },
    cycleId: { type: 'uuid', required: true, reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    skipManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },

    reviewType: {
      type: 'enum',
      enumName: 'hr_appraisal_type_enum',
      enum: ['annual', 'half_yearly', 'quarterly', 'probation', 'project_close', 'promotion', 'pip'],
      default: 'annual',
    },

    selfReviewSubmittedAt: { type: 'datetime' },
    selfReviewSummary: { type: 'text' },
    selfStrengths: { type: 'text' },
    selfImprovements: { type: 'text' },
    selfRating: { type: 'decimal', precision: 5, scale: 2 },

    managerReviewSubmittedAt: { type: 'datetime' },
    managerReviewSummary: { type: 'text' },
    managerStrengths: { type: 'text' },
    managerImprovements: { type: 'text' },
    managerRating: { type: 'decimal', precision: 5, scale: 2 },

    skipReviewSubmittedAt: { type: 'datetime' },
    skipReviewSummary: { type: 'text' },
    skipRating: { type: 'decimal', precision: 5, scale: 2 },

    calibrationNote: { type: 'text' },
    calibrationAdjustment: { type: 'decimal', precision: 5, scale: 2 },

    goalScore: { type: 'decimal', precision: 5, scale: 2 },
    kpiScore: { type: 'decimal', precision: 5, scale: 2 },
    competencyScore: { type: 'decimal', precision: 5, scale: 2 },
    valuesScore: { type: 'decimal', precision: 5, scale: 2 },
    feedback360Score: { type: 'decimal', precision: 5, scale: 2 },
    finalScore: { type: 'decimal', precision: 5, scale: 2 },
    finalRating: { type: 'decimal', precision: 5, scale: 2 },
    finalBucket: {
      type: 'enum',
      enumName: 'hr_appraisal_bucket_enum',
      enum: ['outstanding', 'exceeds', 'meets', 'partial', 'unsatisfactory', 'too_new'],
    },

    promotionRecommended: { type: 'boolean', default: false },
    promotionToPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    incrementRecommended: { type: 'boolean', default: false },
    incrementPercent: { type: 'decimal', precision: 5, scale: 2 },
    bonusRecommended: { type: 'boolean', default: false },
    bonusAmount: { type: 'decimal', precision: 18, scale: 2 },
    pipRecommended: { type: 'boolean', default: false },
    pipReason: { type: 'text' },

    employeeAckAt: { type: 'datetime' },
    employeeAckNote: { type: 'text' },
    sharedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_appraisal_state_enum',
      enum: ['draft', 'self_review', 'manager_review', 'skip_review', 'calibration', 'ready_to_share', 'shared', 'acknowledged', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },

    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cycleId'] },
    { columns: ['employeeId'] },
    { columns: ['managerId'] },
    { columns: ['state'] },
    { columns: ['finalBucket'] },
  ]

  static async actionStartSelfReview(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'draft') continue
      await (this as any).update(id, { state: 'self_review' })
      eventBus.emit('appraisal:self_review_started', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} appraisal(s) opened for self-review`, type: 'info' as const }
  }

  static async actionSubmitSelfReview(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'self_review') continue
      await (this as any).update(id, { state: 'manager_review', selfReviewSubmittedAt: new Date() })
      eventBus.emit('appraisal:self_review_submitted', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} self-review(s) submitted`, type: 'success' as const }
  }

  static async actionSubmitManagerReview(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state !== 'manager_review') continue
      await (this as any).update(id, { state: 'calibration', managerReviewSubmittedAt: new Date() })
      eventBus.emit('appraisal:manager_review_submitted', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} manager review(s) submitted`, type: 'success' as const }
  }

  static async actionShare(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || !['ready_to_share', 'calibration'].includes(a.state)) continue
      await (this as any).update(id, { state: 'shared', sharedAt: new Date() })
      eventBus.emit('appraisal:shared', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} appraisal(s) shared`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', closedAt: new Date() })
      eventBus.emit('appraisal:closed', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} appraisal(s) closed`, type: 'success' as const }
  }
}
