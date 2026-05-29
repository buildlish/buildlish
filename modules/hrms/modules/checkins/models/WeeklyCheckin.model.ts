import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Weekly check-in — Lattice/15Five-style structured weekly self-report.
 * The book emphasises continuous over annual; this captures the
 * employee's perspective on a fixed rhythm.
 *
 * Wins + challenges + priorities + mood + workload are all first-class
 * columns instead of jsonb because aggregating across teams (e.g.
 * "average mood by department this week", "% with blockers") is the
 * primary value, and you want indexes for those.
 */
@Model({
  tableName: 'hr_weekly_checkins',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class WeeklyCheckin extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    templateId: { type: 'uuid', reference: { table: 'hr_checkin_templates', field: 'id', onDelete: 'SET NULL' } },

    weekStartDate: { type: 'date', required: true },
    weekEndDate: { type: 'date' },
    weekLabel: { type: 'string', length: 60 },
    dueAt: { type: 'datetime' },
    submittedAt: { type: 'datetime' },

    moodScore: { type: 'integer' },
    moodLabel: {
      type: 'enum',
      enumName: 'hr_weekly_checkin_mood_label_enum',
      enum: ['great', 'good', 'okay', 'meh', 'rough', 'overwhelmed'],
    },
    workloadLevel: {
      type: 'enum',
      enumName: 'hr_weekly_checkin_workload_enum',
      enum: ['too_little', 'comfortable', 'busy', 'high', 'overloaded'],
    },
    wellbeingScore: { type: 'integer' },
    sentimentScore: { type: 'decimal', precision: 5, scale: 2 },

    wins: { type: 'text' },
    challenges: { type: 'text' },
    priorities: { type: 'text' },
    blockers: { type: 'text' },
    helpNeeded: { type: 'text' },
    learnings: { type: 'text' },
    gratitudeFor: { type: 'text' },
    shoutoutFor: { type: 'string', length: 300 },
    shoutoutEmployeeIds: { type: 'jsonb' },

    goalUpdates: { type: 'jsonb' },
    okrCheckIns: { type: 'jsonb' },

    managerReviewedAt: { type: 'datetime' },
    managerComment: { type: 'text' },
    flaggedForFollowUp: { type: 'boolean', default: false },
    followUpReason: { type: 'string', length: 300 },
    followUpAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_weekly_checkin_state_enum',
      enum: ['draft', 'submitted', 'manager_reviewed', 'discussed_in_1_1', 'skipped', 'overdue'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'weekStartDate'] },
    { columns: ['managerEmployeeId', 'weekStartDate'] },
    { columns: ['departmentId', 'weekStartDate'] },
    { columns: ['state'] },
    { columns: ['moodLabel'] },
    { columns: ['workloadLevel'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('weekly_checkin:submitted', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} check-in(s) submitted`, type: 'success' as const }
  }

  static async actionMarkReviewed(ids: string[]) {
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state === 'manager_reviewed') continue
      await (this as any).update(id, { state: 'manager_reviewed', managerReviewedAt: new Date() })
      eventBus.emit('weekly_checkin:manager_reviewed', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} check-in(s) reviewed`, type: 'info' as const }
  }
}
