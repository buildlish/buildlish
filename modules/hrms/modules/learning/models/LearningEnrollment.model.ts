import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Enrollment — an employee assigned/self-enrolled in a course. Owns
 * the lifecycle from enrolment through cancellation. Per-attempt
 * progress lives in `hr_learning_records` so multiple attempts at the
 * same course are first-class history.
 */
@Model({
  tableName: 'hr_learning_enrollments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LearningEnrollment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    courseId: { type: 'uuid', required: true, reference: { table: 'hr_courses', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    learningPathId: { type: 'uuid', reference: { table: 'hr_learning_paths', field: 'id', onDelete: 'SET NULL' } },
    assignedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    enrollmentSource: {
      type: 'enum',
      enumName: 'hr_learning_enrollment_source_enum',
      enum: ['self', 'manager', 'hr', 'onboarding', 'compliance', 'pip', 'learning_path', 'appraisal_action', 'auto'],
      default: 'self',
    },
    mandatory: { type: 'boolean', default: false },

    enrolledAt: { type: 'datetime' },
    startedAt: { type: 'datetime' },
    dueDate: { type: 'date' },
    completedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },

    progressPercent: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    attemptCount: { type: 'integer', default: 0 },
    bestScore: { type: 'decimal', precision: 5, scale: 2 },
    lastScore: { type: 'decimal', precision: 5, scale: 2 },
    timeSpentMinutes: { type: 'integer', default: 0 },

    seatCost: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    budgetCostCenter: { type: 'string', length: 60 },

    reminderCount: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_learning_enrollment_state_enum',
      enum: ['enrolled', 'in_progress', 'completed', 'passed', 'failed', 'expired', 'cancelled', 'pending_assessment'],
      default: 'enrolled',
      required: true,
    },
    feedback: { type: 'text' },
    rating: { type: 'integer' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['courseId', 'employeeId'] },
    { columns: ['employeeId', 'state'] },
    { columns: ['learningPathId'] },
    { columns: ['enrollmentSource'] },
    { columns: ['dueDate'] },
  ]

  static async actionStart(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state !== 'enrolled') continue
      await (this as any).update(id, { state: 'in_progress', startedAt: new Date(), attemptCount: (e.attemptCount || 0) + 1 })
      eventBus.emit('learning_enrollment:started', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrollment(s) started`, type: 'info' as const }
  }

  static async actionMarkCompleted(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || ['completed', 'passed'].includes(e.state)) continue
      await (this as any).update(id, { state: 'completed', completedAt: new Date(), progressPercent: 100 })
      eventBus.emit('learning_enrollment:completed', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrollment(s) marked complete`, type: 'success' as const }
  }
}
