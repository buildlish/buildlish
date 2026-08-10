import { BaseModel, Model } from '@buildlish/core'

/**
 * TimesheetEntry — one line of logged time: employee × project ×
 * task × date × hours × billability. The `source` field records
 * whether this row was human-typed, imported from calendar, or
 * proposed by the `timesheets.autofill_weekly` skill (then accepted).
 */
@Model({
  tableName: 'hr_timesheet_entries',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One logged time entry: employee × project × task × date × hours.',
    module: 'hrms.timesheets',
    nameField: 'description',
    summaryFields: ['employeeId', 'projectId', 'workDate', 'hours', 'isBillable', 'state'],
  },
})
export class TimesheetEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    timesheetId: { type: 'uuid', reference: { table: 'hr_timesheets', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    projectId: { type: 'uuid', required: true, reference: { table: 'hr_timesheet_projects', field: 'id', onDelete: 'RESTRICT' } },
    taskId: { type: 'uuid', reference: { table: 'hr_timesheet_tasks', field: 'id', onDelete: 'SET NULL' } },

    workDate: { type: 'date', required: true },
    hours: { type: 'decimal', precision: 6, scale: 2, required: true },
    description: { type: 'text' },
    isBillable: { type: 'boolean', default: false },
    billingRate: { type: 'decimal', precision: 18, scale: 2 },
    costRate: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    billableAmount: { type: 'decimal', precision: 18, scale: 2 },
    costAmount: { type: 'decimal', precision: 18, scale: 2 },

    isOvertime: { type: 'boolean', default: false },
    overtimeMultiplier: { type: 'decimal', precision: 5, scale: 3 },

    source: {
      type: 'enum',
      enumName: 'hr_timesheet_entry_source_enum',
      enum: ['manual', 'stopwatch_start_stop', 'calendar_import', 'ai_autofill_accepted', 'ai_autofill_pending', 'attendance_derived', 'jira_import', 'linear_import', 'other_integration'],
      default: 'manual',
    },
    sourceReference: { type: 'string', length: 300 },
    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    aiCategorizationConfidence: { type: 'decimal', precision: 4, scale: 3 },

    approvedByPmAt: { type: 'datetime' },
    approvedByPmEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedByManagerAt: { type: 'datetime' },
    approvedByManagerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    rejectedAt: { type: 'datetime' },
    rejectedReason: { type: 'text' },
    invoicedAt: { type: 'datetime' },
    invoiceReference: { type: 'string', length: 200 },
    isLocked: { type: 'boolean', default: false, help: 'True once invoiced/paid — no further edits.' },

    state: {
      type: 'enum',
      enumName: 'hr_timesheet_entry_state_enum',
      enum: ['draft', 'submitted', 'pm_approved', 'manager_approved', 'rejected', 'invoiced', 'archived'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['employeeId', 'workDate'] },
    { columns: ['projectId', 'workDate'] },
    { columns: ['timesheetId'] },
    { columns: ['state'] },
    { columns: ['isBillable'] },
  ]
}
