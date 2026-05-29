import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Talent review box — one row per (cycle, employee) placement on the
 * 9-box (or configured grid). Stores raw scores AND the calibrated
 * box, so the post-calibration shift from manager-initial to
 * calibrated is queryable (a calibration-quality signal).
 *
 * Box codes follow the canonical 9-box labels (Future Leader, Star,
 * High Impact Performer, Future Star, Core Player, Solid
 * Professional, New To Role, Inconsistent Player, Underperformer) so
 * downstream reports can map to bench/HiPo/PIP buckets without
 * recomputing.
 */
@Model({
  tableName: 'hr_talent_review_boxes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TalentReviewBox extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    cycleId: { type: 'uuid', required: true, reference: { table: 'hr_talent_review_cycles', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    skipManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },

    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },

    performanceAxis: {
      type: 'enum',
      enumName: 'hr_talent_review_box_perf_axis_enum',
      enum: ['low', 'medium', 'high', 'too_new'],
      required: true,
    },
    performanceScore: { type: 'decimal', precision: 5, scale: 2 },
    potentialAxis: {
      type: 'enum',
      enumName: 'hr_talent_review_box_potential_axis_enum',
      enum: ['low', 'medium', 'high', 'too_new'],
      required: true,
    },
    potentialScore: { type: 'decimal', precision: 5, scale: 2 },

    boxCode: { type: 'string', length: 60 },
    boxLabel: { type: 'string', length: 200 },
    isHipo: { type: 'boolean', default: false },
    isLeadershipReady: { type: 'boolean', default: false },
    isCriticalSkillHolder: { type: 'boolean', default: false },
    isFlightRisk: { type: 'boolean', default: false },
    isPipCandidate: { type: 'boolean', default: false },

    managerInitialPerformance: {
      type: 'enum',
      enumName: 'hr_talent_review_box_mgr_init_perf_enum',
      enum: ['low', 'medium', 'high', 'too_new'],
    },
    managerInitialPotential: {
      type: 'enum',
      enumName: 'hr_talent_review_box_mgr_init_pot_enum',
      enum: ['low', 'medium', 'high', 'too_new'],
    },
    calibrationDelta: { type: 'string', length: 60 },
    calibrationNote: { type: 'text' },

    learningAgility: { type: 'integer' },
    strategicThinking: { type: 'integer' },
    leadershipAbility: { type: 'integer' },
    executionStrength: { type: 'integer' },
    selfAwareness: { type: 'integer' },

    aspirationTrack: {
      type: 'enum',
      enumName: 'hr_talent_review_box_aspiration_enum',
      enum: ['individual_contributor', 'manager', 'executive', 'specialist', 'unclear', 'lateral_change'],
    },
    readinessLevel: {
      type: 'enum',
      enumName: 'hr_talent_review_box_readiness_enum',
      enum: ['ready_now', 'ready_1_year', 'ready_2_3_years', 'ready_3_5_years', 'not_aiming_higher', 'too_new'],
      default: 'ready_2_3_years',
    },

    talentPoolMemberships: { type: 'jsonb' },
    recommendedDevelopmentAreas: { type: 'text' },
    recommendedActions: { type: 'text' },
    riskFactors: { type: 'text' },

    sharedWithEmployeeAt: { type: 'datetime' },
    employeeAckAt: { type: 'datetime' },
    employeeReaction: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_talent_review_box_state_enum',
      enum: ['draft', 'manager_submitted', 'in_calibration', 'calibrated', 'shared', 'acknowledged', 'archived'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cycleId', 'employeeId'] },
    { columns: ['employeeId'] },
    { columns: ['managerEmployeeId'] },
    { columns: ['boxCode'] },
    { columns: ['isHipo'] },
    { columns: ['readinessLevel'] },
    { columns: ['state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state !== 'draft') continue
      await (this as any).update(id, { state: 'manager_submitted' })
      eventBus.emit('talent_review_box:submitted', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} placement(s) submitted`, type: 'info' as const }
  }

  static async actionCalibrate(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'calibrated') continue
      await (this as any).update(id, { state: 'calibrated' })
      eventBus.emit('talent_review_box:calibrated', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} placement(s) calibrated`, type: 'success' as const }
  }

  static async actionShareWithEmployee(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'shared') continue
      await (this as any).update(id, { state: 'shared', sharedWithEmployeeAt: new Date() })
      eventBus.emit('talent_review_box:shared', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} placement(s) shared`, type: 'info' as const }
  }
}
