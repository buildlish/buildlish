import { BaseModel, Model } from '@buildlish/core'

/**
 * Task Dependency — predecessor/successor relationship between two tasks.
 *
 * Drives the Gantt chart's critical path and blocks task transitions
 * (e.g. you can't start a task whose predecessor isn't done if `kind` is
 * `finish_to_start`). PMI-standard kinds supported.
 */
@Model({
  tableName: 'project_task_dependencies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTaskDependency extends BaseModel {
  static schema = {
    id:           { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    predecessorId:{ type: 'uuid', required: true,
                    reference: { table: 'project_tasks', field: 'id', onDelete: 'CASCADE' } },
    successorId:  { type: 'uuid', required: true,
                    reference: { table: 'project_tasks', field: 'id', onDelete: 'CASCADE' } },

    kind: {
      type: 'enum',
      enumName: 'project_dep_kind_enum',
      enum: ['finish_to_start', 'start_to_start', 'finish_to_finish', 'start_to_finish'],
      default: 'finish_to_start',
      required: true,
    },
    lagDays:     { type: 'integer', default: 0,
                   help: 'Positive = lag (delay), negative = lead (overlap)' },
    isHard:      { type: 'boolean', default: true,
                   help: 'Hard dependencies block transitions; soft ones only warn' },
    notes:       { type: 'text' },
  }

  static indexes = [
    { columns: ['predecessorId', 'successorId'], unique: true },
    { columns: ['successorId'] },
  ]
}
