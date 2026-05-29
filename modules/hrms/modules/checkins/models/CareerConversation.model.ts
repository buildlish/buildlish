import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Career conversation — periodic structured discussion of the
 * employee's career aspirations, perceived next steps, and risk of
 * leaving. Distinct from a regular 1:1 because:
 *   - Cadence is quarterly / half-yearly, not weekly
 *   - Should be private to (employee, manager, HRBP) — not in the
 *     team feed
 *   - Captures specific aspirational data that feeds talent_review
 *     and succession (target role, willingness to relocate, flight
 *     risk self-report).
 */
@Model({
  tableName: 'hr_career_conversations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CareerConversation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    mentorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    conversationDate: { type: 'date', required: true },
    conversationKind: {
      type: 'enum',
      enumName: 'hr_career_conv_kind_enum',
      enum: ['quarterly', 'half_yearly', 'annual', 'post_appraisal', 'pre_appraisal', 'pre_increment', 'pre_role_change', 'new_hire_90', 'returning_from_leave', 'flight_risk_intervention', 'high_potential_check_in', 'ad_hoc'],
      default: 'quarterly',
    },
    durationMinutes: { type: 'integer' },

    aspirationStatement: { type: 'text' },
    careerHorizonYears: { type: 'integer' },
    preferredCareerTrack: {
      type: 'enum',
      enumName: 'hr_career_conv_track_enum',
      enum: ['individual_contributor', 'manager', 'executive', 'specialist', 'lateral_change', 'unsure', 'other'],
    },
    targetJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    targetGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    targetDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    targetLocationCity: { type: 'string', length: 100 },
    targetLocationCountry: { type: 'string', length: 100 },

    willingnessToRelocate: { type: 'boolean' },
    willingnessToTravel: { type: 'boolean' },
    interestedInRotations: { type: 'boolean' },
    interestedInMentoring: { type: 'boolean' },
    interestedInBeingMentored: { type: 'boolean' },
    constraints: { type: 'text' },

    strengthsToBuildOn: { type: 'text' },
    skillsToGrow: { type: 'jsonb' },
    experiencesNeeded: { type: 'text' },
    blockers: { type: 'text' },

    employeeReportedFlightRisk: {
      type: 'enum',
      enumName: 'hr_career_conv_flight_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent'],
      default: 'low',
    },
    managerReportedFlightRisk: {
      type: 'enum',
      enumName: 'hr_career_conv_mgr_flight_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent'],
      default: 'low',
    },
    flightRiskFactors: { type: 'jsonb' },
    retentionLevers: { type: 'jsonb' },

    nextStepsPlan: { type: 'text' },
    plannedDevelopmentGoalIds: { type: 'jsonb' },
    plannedStretchAssignments: { type: 'text' },
    plannedMentorAssignments: { type: 'text' },
    plannedCourses: { type: 'jsonb' },

    sharedWithEmployee: { type: 'boolean', default: false },
    sharedWithHr: { type: 'boolean', default: true },
    feedsTalentReview: { type: 'boolean', default: true },

    privateManagerNote: { type: 'text' },
    privateHrNote: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_career_conv_state_enum',
      enum: ['scheduled', 'in_progress', 'completed', 'no_show', 'cancelled', 'pending_actions'],
      default: 'scheduled',
      required: true,
    },
    nextConversationDueDate: { type: 'date' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'conversationDate'] },
    { columns: ['managerEmployeeId'] },
    { columns: ['state'] },
    { columns: ['employeeReportedFlightRisk'] },
    { columns: ['managerReportedFlightRisk'] },
  ]

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'completed') continue
      await (this as any).update(id, { state: 'completed' })
      eventBus.emit('career_conversation:completed', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} career conversation(s) completed`, type: 'success' as const }
  }
}
