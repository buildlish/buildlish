import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Learning record — the immutable proof of a learning attempt. One row
 * per (enrollment, attempt) pair. When marked completed with passing
 * score, fires `learning_record:completed` which the learning module
 * listener consumes to upsert skill rows in `hr_employee_skills`.
 */
@Model({
  tableName: 'hr_learning_records',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LearningRecord extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    enrollmentId: { type: 'uuid', required: true, reference: { table: 'hr_learning_enrollments', field: 'id', onDelete: 'CASCADE' } },
    courseId: { type: 'uuid', required: true, reference: { table: 'hr_courses', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    attemptNumber: { type: 'integer', default: 1 },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    timeSpentMinutes: { type: 'integer' },

    score: { type: 'decimal', precision: 5, scale: 2 },
    passingScore: { type: 'decimal', precision: 5, scale: 2 },
    passed: { type: 'boolean' },
    moduleProgress: { type: 'jsonb' },
    assessmentDetail: { type: 'jsonb' },

    feedback: { type: 'text' },
    instructorComments: { type: 'text' },
    certificateId: { type: 'uuid', reference: { table: 'hr_employee_certifications', field: 'id', onDelete: 'SET NULL' } },
    certificateUrl: { type: 'string', length: 500 },

    state: {
      type: 'enum',
      enumName: 'hr_learning_record_state_enum',
      enum: ['in_progress', 'submitted', 'graded', 'passed', 'failed', 'cancelled'],
      default: 'in_progress',
      required: true,
    },
  }

  static indexes = [
    { columns: ['enrollmentId', 'attemptNumber'] },
    { columns: ['employeeId', 'completedAt'] },
    { columns: ['courseId'] },
    { columns: ['state'] },
  ]

  static async actionMarkPassed(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'passed') continue
      await (this as any).update(id, { state: 'passed', passed: true, completedAt: new Date() })
      eventBus.emit('learning_record:completed', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} record(s) passed`, type: 'success' as const }
  }
}
