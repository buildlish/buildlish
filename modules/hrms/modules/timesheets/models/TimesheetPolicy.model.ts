import { BaseModel, Model } from '@buildlish/core'

/**
 * TimesheetPolicy — completion + billability rules a Timesheet must
 * pass to auto-approve. Consumed by the anomaly-detection and
 * auto-approve skills.
 */
@Model({
  tableName: 'hr_timesheet_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Completion + billability rules governing timesheets: expected hours per week, must-fill %, auto-approve thresholds.',
    module: 'hrms.timesheets',
    nameField: 'name',
    summaryFields: ['name', 'branchId', 'expectedHoursPerWeek', 'billableTargetPercent', 'requiresManagerApproval'],
  },
})
export class TimesheetPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    isCompanyDefault: { type: 'boolean', default: false },

    // Completion
    expectedHoursPerWeek: { type: 'decimal', precision: 5, scale: 2, default: 40 },
    minEntriesPerDay: { type: 'integer', default: 1 },
    maxHoursPerDay: { type: 'decimal', precision: 5, scale: 2, default: 12 },
    mustFillWeekdays: { type: 'boolean', default: true },
    completenessThresholdPercent: { type: 'integer', default: 90, help: 'Below this, auto-nudge the employee.' },

    // Billability targets
    billableTargetPercent: { type: 'integer', default: 75 },
    utilizationTargetPercent: { type: 'integer', default: 80 },

    // Auto-workflow
    autoSubmitOnCompleteness: { type: 'boolean', default: false },
    autoApproveConfidenceThreshold: { type: 'decimal', precision: 4, scale: 3, default: 0.9 },
    requiresManagerApproval: { type: 'boolean', default: true },
    requiresPmApproval: { type: 'boolean', default: false },
    autoLockAfterInvoice: { type: 'boolean', default: true },

    // Reminders
    reminderDayOfWeek: {
      type: 'enum',
      enumName: 'hr_timesheet_pol_reminder_day_enum',
      enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      default: 'fri',
    },
    reminderHourLocal: { type: 'integer', default: 15 },
    escalateAfterHoursOverdue: { type: 'integer', default: 48 },
    escalateToEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    // Anomaly detection
    anomalyEnabled: { type: 'boolean', default: true },
    anomalyZThreshold: { type: 'decimal', precision: 5, scale: 3, default: 2.5 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['branchId'] },
    { columns: ['isCompanyDefault'] },
  ]
}
