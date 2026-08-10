import { BaseModel, Model } from '@buildlish/core'

/**
 * TimesheetTask — a sub-work item on a TimesheetProject, giving
 * consulting/agency time granularity ("Discovery", "Sprint 3",
 * "Wireframes v2"). Optional — a project can log directly without
 * tasks if `TimesheetProject.requiresTaskLevel = false`.
 */
@Model({
  tableName: 'hr_timesheet_tasks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A task within a project. Timesheet entries can optionally attribute time to a specific task.',
    module: 'hrms.timesheets',
    nameField: 'name',
    summaryFields: ['code', 'name', 'projectId', 'state'],
  },
})
export class TimesheetTask extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    projectId: { type: 'uuid', required: true, reference: { table: 'hr_timesheet_projects', field: 'id', onDelete: 'CASCADE' } },
    parentTaskId: { type: 'uuid', reference: { table: 'hr_timesheet_tasks', field: 'id', onDelete: 'SET NULL' } },

    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    startDate: { type: 'date' },
    dueDate: { type: 'date' },
    estimatedHours: { type: 'decimal', precision: 10, scale: 2 },
    actualHours: { type: 'decimal', precision: 10, scale: 2, default: 0 },
    isBillable: { type: 'boolean', default: false },
    billingRateOverride: { type: 'decimal', precision: 18, scale: 2 },
    sequence: { type: 'integer', default: 10 },
    tags: { type: 'jsonb' },
    state: {
      type: 'enum',
      enumName: 'hr_timesheet_task_state_enum',
      enum: ['open', 'in_progress', 'blocked', 'done', 'cancelled'],
      default: 'open',
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['projectId'] },
    { columns: ['state'] },
    { columns: ['ownerEmployeeId'] },
  ]
}
