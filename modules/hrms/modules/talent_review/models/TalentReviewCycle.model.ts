import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Talent review cycle — the formal calibration window where leaders
 * sit down and place every employee on the 9-box, debate succession
 * readiness, and identify HiPos. Distinct from `PerformanceCycle`
 * (which is about appraisal scoring) — talent review is forward-
 * looking, while appraisal is backward-looking.
 */
@Model({
  tableName: 'hr_talent_review_cycles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TalentReviewCycle extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    cycleType: {
      type: 'enum',
      enumName: 'hr_talent_review_cycle_type_enum',
      enum: ['annual', 'half_yearly', 'leadership_review', 'critical_role_review', 'hipo_review', 'succession_review', 'mid_year_check', 'post_promotion'],
      default: 'annual',
    },

    performanceCycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    scopeRule: { type: 'jsonb' },
    scopeDescription: { type: 'string', length: 300 },
    populationCount: { type: 'integer' },
    reviewedCount: { type: 'integer', default: 0 },

    boxGridDefinition: { type: 'jsonb' },
    boxGridSize: {
      type: 'enum',
      enumName: 'hr_talent_review_grid_size_enum',
      enum: ['nine_box_3x3', 'sixteen_box_4x4', 'twenty_five_box_5x5', 'four_box_2x2', 'six_box_2x3', 'custom'],
      default: 'nine_box_3x3',
    },
    performanceAxisDefinition: { type: 'jsonb' },
    potentialAxisDefinition: { type: 'jsonb' },

    hipoCriteria: { type: 'text' },
    hipoTargetPercent: { type: 'decimal', precision: 5, scale: 2 },

    calibrationStartDate: { type: 'date' },
    calibrationEndDate: { type: 'date' },
    publishDate: { type: 'date' },
    talkbackDeadline: { type: 'date' },

    requireSkipLevelInput: { type: 'boolean', default: true },
    requireHrbpReview: { type: 'boolean', default: true },
    shareBoxWithEmployee: { type: 'boolean', default: false },

    state: {
      type: 'enum',
      enumName: 'hr_talent_review_cycle_state_enum',
      enum: ['draft', 'data_collection', 'in_calibration', 'calibrated', 'published', 'archived', 'cancelled'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['calibrationStartDate'] },
  ]

  static async actionOpen(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state !== 'draft') continue
      await (this as any).update(id, { state: 'data_collection' })
      eventBus.emit('talent_review_cycle:opened', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) opened`, type: 'info' as const }
  }

  static async actionPublish(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'published') continue
      await (this as any).update(id, { state: 'published', publishDate: c.publishDate || new Date() })
      eventBus.emit('talent_review_cycle:published', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) published`, type: 'success' as const }
  }
}
