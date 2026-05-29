import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * 360-degree feedback request — one row per reviewer giving feedback on
 * a subject. Stores both the structured competency-by-competency scores
 * (in `responses`) and the open-text narrative, with anonymity flags so
 * the recipient view can scrub identifying detail.
 */
@Model({
  tableName: 'hr_feedback_360s',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Feedback360 extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'CASCADE' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },

    subjectEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    reviewerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    reviewerExternalEmail: { type: 'string', length: 200 },
    reviewerName: { type: 'string', length: 200 },

    relationship: {
      type: 'enum',
      enumName: 'hr_feedback_relationship_enum',
      enum: ['self', 'manager', 'skip_manager', 'peer', 'direct_report', 'cross_functional', 'customer', 'external'],
      required: true,
    },

    requestedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    requestedAt: { type: 'datetime' },
    dueDate: { type: 'date' },
    remindersSent: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },

    isAnonymous: { type: 'boolean', default: true },
    isOptional: { type: 'boolean', default: false },

    responses: { type: 'jsonb' },
    overallRating: { type: 'decimal', precision: 5, scale: 2 },
    strengths: { type: 'text' },
    improvements: { type: 'text' },
    keepDoing: { type: 'text' },
    startDoing: { type: 'text' },
    stopDoing: { type: 'text' },

    submittedAt: { type: 'datetime' },
    sharedWithSubjectAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_feedback_state_enum',
      enum: ['draft', 'requested', 'in_progress', 'submitted', 'shared', 'declined', 'expired', 'cancelled'],
      default: 'draft',
      required: true,
    },

    privateHrNote: { type: 'text' },
  }

  static indexes = [
    { columns: ['appraisalId'] },
    { columns: ['subjectEmployeeId'] },
    { columns: ['reviewerEmployeeId'] },
    { columns: ['cycleId'] },
    { columns: ['state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const f: any = await (this as any).findById(id)
      if (!f || !['requested', 'in_progress'].includes(f.state)) continue
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('feedback360:submitted', { id, ...f })
    }
    return { effect: 'reload' as const, message: `${ids.length} feedback submission(s)`, type: 'success' as const }
  }

  static async actionDecline(ids: string[]) {
    for (const id of ids) {
      const f: any = await (this as any).findById(id)
      if (!f || ['submitted', 'declined', 'cancelled'].includes(f.state)) continue
      await (this as any).update(id, { state: 'declined' })
      eventBus.emit('feedback360:declined', { id, ...f })
    }
    return { effect: 'reload' as const, message: `${ids.length} feedback request(s) declined`, type: 'warning' as const }
  }
}
