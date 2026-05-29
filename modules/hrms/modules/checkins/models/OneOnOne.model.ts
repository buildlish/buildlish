import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * 1:1 — a scheduled manager-employee meeting record. The agenda items
 * live in `hr_one_on_one_notes` so each item can have its own
 * status, owner, and follow-up date. The 1:1 itself carries the
 * recurring-series id so canceling one occurrence doesn't kill the
 * series.
 *
 * Mood / priorities / blockers go in the weekly check-in
 * (`hr_weekly_checkins`), not here, because 1:1s have variable
 * cadence per relationship while weekly check-ins are uniform org-
 * wide rituals.
 */
@Model({
  tableName: 'hr_one_on_ones',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OneOnOne extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    seriesCode: { type: 'string', length: 80 },

    managerEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    templateId: { type: 'uuid', reference: { table: 'hr_checkin_templates', field: 'id', onDelete: 'SET NULL' } },

    meetingKind: {
      type: 'enum',
      enumName: 'hr_one_on_one_kind_enum',
      enum: ['regular_1_1', 'skip_level', 'mentor_session', 'coaching', 'goal_review', 'career_conversation', 'project_review', 'feedback_session', 'wellbeing_check', 'first_1_1', 'return_from_leave', 'custom'],
      default: 'regular_1_1',
    },

    scheduledAt: { type: 'datetime', required: true },
    scheduledDurationMinutes: { type: 'integer', default: 30 },
    locationOrUrl: { type: 'string', length: 300 },
    actualStartedAt: { type: 'datetime' },
    actualEndedAt: { type: 'datetime' },
    actualDurationMinutes: { type: 'integer' },

    employeePreNotes: { type: 'text' },
    managerPreNotes: { type: 'text' },
    publicSummary: { type: 'text' },
    employeePrivateNotes: { type: 'text' },
    managerPrivateNotes: { type: 'text' },

    agendaItemCount: { type: 'integer', default: 0 },
    actionItemCount: { type: 'integer', default: 0 },
    completedActionItemCount: { type: 'integer', default: 0 },

    rescheduledCount: { type: 'integer', default: 0 },
    cancelledCount: { type: 'integer', default: 0 },
    lastRescheduledBy: {
      type: 'enum',
      enumName: 'hr_one_on_one_rescheduled_by_enum',
      enum: ['manager', 'employee', 'system', 'other'],
    },

    employeeRating: { type: 'integer' },
    managerRating: { type: 'integer' },
    employeeFelt: {
      type: 'enum',
      enumName: 'hr_one_on_one_employee_felt_enum',
      enum: ['energised', 'engaged', 'neutral', 'frustrated', 'drained', 'unclear'],
    },

    coversAppraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },
    coversGoalIds: { type: 'jsonb' },
    coversDevelopmentGoalIds: { type: 'jsonb' },
    careerConversationId: { type: 'uuid', reference: { table: 'hr_career_conversations', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_one_on_one_state_enum',
      enum: ['scheduled', 'in_progress', 'completed', 'no_show', 'cancelled', 'rescheduled', 'pending_followup'],
      default: 'scheduled',
      required: true,
    },
    nextScheduledAt: { type: 'datetime' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['managerEmployeeId', 'employeeId', 'scheduledAt'] },
    { columns: ['employeeId', 'scheduledAt'] },
    { columns: ['state'] },
    { columns: ['seriesCode'] },
  ]

  static async actionStart(ids: string[]) {
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state !== 'scheduled') continue
      await (this as any).update(id, { state: 'in_progress', actualStartedAt: new Date() })
      eventBus.emit('one_on_one:started', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} 1:1(s) started`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state === 'completed') continue
      const ended = new Date()
      const minutes = o.actualStartedAt
        ? Math.round((ended.getTime() - new Date(o.actualStartedAt).getTime()) / 60000)
        : null
      await (this as any).update(id, {
        state: 'completed',
        actualEndedAt: ended,
        actualDurationMinutes: minutes,
      })
      eventBus.emit('one_on_one:completed', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} 1:1(s) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled', cancelledCount: (o.cancelledCount || 0) + 1 })
      eventBus.emit('one_on_one:cancelled', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} 1:1(s) cancelled`, type: 'warning' as const }
  }
}
