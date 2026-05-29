import { BaseModel, Model } from '@buildlish/core'

/**
 * Task Recurrence — config that turns a template task into a periodic
 * generator. Cron worker iterates active recurrences and clones the
 * template (offsetting dates) into a fresh task.
 */
@Model({
  tableName: 'project_task_recurrences',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTaskRecurrence extends BaseModel {
  static schema = {
    id:             { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    templateTaskId: { type: 'uuid', required: true,
                      reference: { table: 'project_tasks', field: 'id', onDelete: 'CASCADE' } },

    name:        { type: 'string', length: 200 },
    description: { type: 'text' },

    // ── Recurrence rule ──
    intervalValue: { type: 'integer', default: 1, required: true,
                     help: 'How many of `unit`s between repeats' },
    intervalUnit: {
      type: 'enum',
      enumName: 'project_recurrence_unit_enum',
      enum: ['day', 'week', 'month', 'year'],
      default: 'week',
      required: true,
    },
    weekdays: { type: 'jsonb', help: 'For "week" — array of 0..6 (Mon=0)' },
    monthDay: { type: 'integer', help: 'For "month" — 1..31' },
    monthOrdinal: {
      type: 'enum',
      enumName: 'project_recurrence_ordinal_enum',
      enum: ['first', 'second', 'third', 'fourth', 'last'],
      help: 'For "month" relative — e.g. "first Tuesday"',
    },

    // ── Stop condition ──
    endKind: {
      type: 'enum',
      enumName: 'project_recurrence_end_kind_enum',
      enum: ['forever', 'until_date', 'count'],
      default: 'forever',
      required: true,
    },
    endDate:       { type: 'date' },
    maxOccurrences:{ type: 'integer' },
    occurrenceCount:{ type: 'integer', default: 0 },

    // ── Generation tracking ──
    lastGeneratedAt: { type: 'datetime' },
    nextDueAt:       { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['templateTaskId'] },
    { columns: ['nextDueAt', 'isActive'] },
  ]
}
