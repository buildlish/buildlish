import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Talent pool member — join of (pool, employee). Carries the
 * nomination metadata, readiness, the named successor-for-role link
 * when relevant, and the lifecycle status (active / graduated / left).
 */
@Model({
  tableName: 'hr_talent_pool_members',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TalentPoolMember extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    poolId: { type: 'uuid', required: true, reference: { table: 'hr_talent_pools', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    cycleId: { type: 'uuid', reference: { table: 'hr_talent_review_cycles', field: 'id', onDelete: 'SET NULL' } },
    sourceBoxId: { type: 'uuid', reference: { table: 'hr_talent_review_boxes', field: 'id', onDelete: 'SET NULL' } },
    nominatedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    addedDate: { type: 'date' },
    expectedDuration: {
      type: 'enum',
      enumName: 'hr_talent_pool_member_duration_enum',
      enum: ['short_term_6m', 'medium_term_12m', 'long_term_24m', 'open_ended', 'until_role_filled'],
      default: 'medium_term_12m',
    },
    expectedExitDate: { type: 'date' },

    readinessLevel: {
      type: 'enum',
      enumName: 'hr_talent_pool_member_readiness_enum',
      enum: ['ready_now', 'ready_1_year', 'ready_2_3_years', 'ready_3_5_years', 'too_early', 'graduated', 'unknown'],
      default: 'ready_2_3_years',
    },
    successorForJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    successorForEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    successorSequence: { type: 'integer' },

    developmentPlan: { type: 'text' },
    developmentBudgetAllocated: { type: 'decimal', precision: 18, scale: 2 },
    coachAssignedEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    mentorAssignedEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    progressNotes: { type: 'text' },
    lastProgressReviewDate: { type: 'date' },
    flightRiskLevel: {
      type: 'enum',
      enumName: 'hr_talent_pool_member_flight_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent'],
      default: 'low',
    },

    isAwareOfMembership: { type: 'boolean', default: false },
    informedAt: { type: 'datetime' },
    graduatedToRoleId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    graduatedAt: { type: 'datetime' },
    exitReason: {
      type: 'enum',
      enumName: 'hr_talent_pool_member_exit_enum',
      enum: ['promoted', 'role_change', 'transferred', 'left_company', 'voluntary_exit_pool', 'underperformed', 'pool_dissolved'],
    },

    state: {
      type: 'enum',
      enumName: 'hr_talent_pool_member_state_enum',
      enum: ['nominated', 'active', 'on_hold', 'graduated', 'left', 'archived'],
      default: 'nominated',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['poolId', 'employeeId'] },
    { columns: ['employeeId'] },
    { columns: ['successorForJobPositionId'] },
    { columns: ['state'] },
    { columns: ['readinessLevel'] },
  ]

  static async actionMarkGraduated(ids: string[]) {
    for (const id of ids) {
      const m: any = await (this as any).findById(id)
      if (!m || m.state === 'graduated') continue
      await (this as any).update(id, { state: 'graduated', graduatedAt: new Date() })
      eventBus.emit('talent_pool_member:graduated', { id, ...m })
    }
    return { effect: 'reload' as const, message: `${ids.length} member(s) graduated`, type: 'success' as const }
  }
}
