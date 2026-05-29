import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Interview — one scheduled assessment session with one applicant.
 * Multiple interviews are normal (phone screen, tech, system design,
 * onsite, bar-raiser). Aggregate score on the Applicant is the average
 * of completed interview scores, refreshed by hook.
 */
@Model({
  tableName: 'hr_interviews',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Interview extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    applicantId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_applicants', field: 'id', onDelete: 'CASCADE' },
    },
    jobOpeningId: { type: 'uuid', reference: { table: 'hr_job_openings', field: 'id', onDelete: 'SET NULL' } },
    stageId: { type: 'uuid', reference: { table: 'hr_recruitment_stages', field: 'id', onDelete: 'SET NULL' } },

    title: { type: 'string', required: true, length: 200 },                // 'System Design — Alice & Bob'
    interviewType: {
      type: 'enum',
      enumName: 'hr_interview_type_enum',
      enum: ['phone_screen', 'recruiter_screen', 'technical', 'behavioural', 'system_design', 'culture', 'onsite', 'bar_raiser', 'panel', 'reference'],
      default: 'technical',
    },
    mode: {
      type: 'enum',
      enumName: 'hr_interview_mode_enum',
      enum: ['in_person', 'video', 'phone', 'take_home'],
      default: 'video',
    },

    // Scheduling
    scheduledAt: { type: 'datetime' },
    durationMinutes: { type: 'integer', default: 60 },
    endsAt: { type: 'datetime' },
    locationOrUrl: { type: 'string', length: 500 },                        // office room or meeting link
    timezone: { type: 'string', length: 60 },

    // People
    interviewerIds: { type: 'jsonb' },                                     // [employeeId, ...]
    primaryInterviewerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    // Outcome
    state: {
      type: 'enum',
      enumName: 'hr_interview_state_enum',
      enum: ['scheduled', 'rescheduled', 'completed', 'no_show', 'cancelled'],
      default: 'scheduled',
      required: true,
    },
    score: { type: 'integer' },                                            // 0..100
    recommendation: {
      type: 'enum',
      enumName: 'hr_interview_recommendation_enum',
      enum: ['strong_no', 'no', 'lean_no', 'lean_yes', 'yes', 'strong_yes'],
    },
    feedback: { type: 'text' },                                            // structured: visible to HM
    privateNotes: { type: 'text' },                                        // calibration-only
    recordingUrl: { type: 'string', length: 500 },

    completedAt: { type: 'datetime' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['applicantId', 'scheduledAt'] },
    { columns: ['state'] },
    { columns: ['primaryInterviewerId'] },
  ]

  static async actionMarkCompleted(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', completedAt: now })
      eventBus.emit('interview:completed', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} interview(s) marked completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('interview:cancelled', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} interview(s) cancelled`, type: 'warning' as const }
  }
}
