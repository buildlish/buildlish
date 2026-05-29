import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Performance cycle — the HR-defined window in which goals are set,
 * progress tracked, KPIs scored and appraisals run. Companies usually
 * have annual + quarterly cycles in flight at the same time, so cycles
 * carry their own state machine independent of any single appraisal.
 */
@Model({
  tableName: 'hr_performance_cycles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PerformanceCycle extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    cycleType: {
      type: 'enum',
      enumName: 'hr_perf_cycle_type_enum',
      enum: ['annual', 'half_yearly', 'quarterly', 'monthly', 'project_based', 'probation'],
      default: 'annual',
      required: true,
    },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },
    goalSettingDeadline: { type: 'date' },
    midCycleCheckinDate: { type: 'date' },
    selfReviewDeadline: { type: 'date' },
    managerReviewDeadline: { type: 'date' },
    calibrationDate: { type: 'date' },
    publishDate: { type: 'date' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    ownerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    ratingScale: {
      type: 'enum',
      enumName: 'hr_perf_rating_scale_enum',
      enum: ['5_point', '4_point', '3_point', '10_point', 'pip_meets_exceeds', 'narrative_only'],
      default: '5_point',
    },
    ratingBands: { type: 'jsonb' },

    forceRanking: { type: 'boolean', default: false },
    bellCurveTargets: { type: 'jsonb' },
    allowSelfRating: { type: 'boolean', default: true },
    requirePeerReview: { type: 'boolean', default: false },
    requireSkipLevelReview: { type: 'boolean', default: false },
    require360: { type: 'boolean', default: false },
    weightGoals: { type: 'decimal', precision: 5, scale: 2, default: '60' },
    weightCompetencies: { type: 'decimal', precision: 5, scale: 2, default: '30' },
    weightValues: { type: 'decimal', precision: 5, scale: 2, default: '10' },

    state: {
      type: 'enum',
      enumName: 'hr_perf_cycle_state_enum',
      enum: ['draft', 'goal_setting', 'in_progress', 'review', 'calibration', 'closed', 'archived'],
      default: 'draft',
      required: true,
    },

    appraisalCount: { type: 'integer', default: 0 },
    completedCount: { type: 'integer', default: 0 },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['startDate', 'endDate'] },
    { columns: ['cycleType'] },
  ]

  static async actionOpen(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state !== 'draft') continue
      await (this as any).update(id, { state: 'goal_setting' })
      eventBus.emit('perf_cycle:opened', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) opened`, type: 'info' as const }
  }

  static async actionStartReview(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || !['goal_setting', 'in_progress'].includes(c.state)) continue
      await (this as any).update(id, { state: 'review' })
      eventBus.emit('perf_cycle:review_started', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) entered review`, type: 'info' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', publishDate: c.publishDate || new Date() })
      eventBus.emit('perf_cycle:closed', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) closed`, type: 'success' as const }
  }
}
