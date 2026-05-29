import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Development goal — career-growth goal kept SEPARATE from the
 * existing `hr_goals` (which holds delivery / OKR commitments).
 *
 * Mixing them is the most common HRMS mistake (Lattice / 15Five
 * explicitly split them). Development goals run on a longer horizon
 * (6-24 months), aren't typically weighted into appraisal scoring,
 * and link to courses / mentors / stretch assignments rather than
 * KPIs / KRs.
 */
@Model({
  tableName: 'hr_development_goals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DevelopmentGoal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    title: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    mentorId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    coachId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    developmentArea: {
      type: 'enum',
      enumName: 'hr_dev_goal_area_enum',
      enum: ['technical_skill', 'leadership', 'communication', 'business_acumen', 'domain_expertise', 'people_management', 'execution', 'strategic_thinking', 'innovation', 'wellbeing', 'cross_functional', 'language', 'certification', 'other'],
      required: true,
    },
    horizon: {
      type: 'enum',
      enumName: 'hr_dev_goal_horizon_enum',
      enum: ['3_months', '6_months', '12_months', '18_months', '24_months', 'open_ended'],
      default: '12_months',
    },

    motivation: { type: 'text' },
    successCriteria: { type: 'text' },
    targetSkill: { type: 'string', length: 200 },
    targetSkillLevel: {
      type: 'enum',
      enumName: 'hr_dev_goal_skill_level_enum',
      enum: ['beginner', 'intermediate', 'advanced', 'expert', 'mastery'],
    },
    targetJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    targetCertificationId: { type: 'uuid', reference: { table: 'hr_certifications', field: 'id', onDelete: 'SET NULL' } },

    startDate: { type: 'date' },
    targetDate: { type: 'date' },
    completedDate: { type: 'date' },

    progressPercent: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    confidenceLevel: {
      type: 'enum',
      enumName: 'hr_dev_goal_confidence_enum',
      enum: ['on_track', 'at_risk', 'off_track', 'blocked', 'unknown'],
      default: 'unknown',
    },

    plannedCourseIds: { type: 'jsonb' },
    plannedStretchAssignments: { type: 'text' },
    plannedReading: { type: 'text' },
    plannedRelationships: { type: 'text' },
    plannedExperiences: { type: 'text' },

    enrollmentIds: { type: 'jsonb' },
    completedCertificationIds: { type: 'jsonb' },
    relatedAppraisalIds: { type: 'jsonb' },

    visibility: {
      type: 'enum',
      enumName: 'hr_dev_goal_visibility_enum',
      enum: ['employee_only', 'manager', 'mentor_too', 'hr', 'team'],
      default: 'manager',
    },

    state: {
      type: 'enum',
      enumName: 'hr_dev_goal_state_enum',
      enum: ['draft', 'active', 'on_hold', 'achieved', 'partially_achieved', 'abandoned', 'archived'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'state'] },
    { columns: ['managerId'] },
    { columns: ['developmentArea'] },
    { columns: ['targetDate'] },
  ]

  static async actionMarkActive(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state !== 'draft') continue
      await (this as any).update(id, { state: 'active', startDate: g.startDate || new Date() })
      eventBus.emit('development_goal:activated', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} development goal(s) activated`, type: 'info' as const }
  }

  static async actionMarkAchieved(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state === 'achieved') continue
      await (this as any).update(id, { state: 'achieved', progressPercent: 100, completedDate: new Date() })
      eventBus.emit('development_goal:achieved', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} development goal(s) achieved`, type: 'success' as const }
  }
}
