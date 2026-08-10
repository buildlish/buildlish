import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Timesheet — the weekly submitted document that groups entries and
 * moves through the submit / approve / lock lifecycle. Some setups
 * skip this row and treat entries as first-class; keeping it gives us
 * per-week totals + one signature per week + an anchor for
 * completeness checks and reminders.
 */
@Model({
  tableName: 'hr_timesheets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A weekly timesheet document grouping entries with submit/approve lifecycle.',
    module: 'hrms.timesheets',
    nameField: 'code',
    summaryFields: ['code', 'employeeId', 'periodStart', 'totalHours', 'billableHours', 'state'],
  },
})
export class Timesheet extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },
    weekNumber: { type: 'integer' },
    year: { type: 'integer' },

    totalHours: { type: 'decimal', precision: 8, scale: 2, default: 0 },
    billableHours: { type: 'decimal', precision: 8, scale: 2, default: 0 },
    nonBillableHours: { type: 'decimal', precision: 8, scale: 2, default: 0 },
    overtimeHours: { type: 'decimal', precision: 8, scale: 2, default: 0 },
    utilizationPercent: { type: 'decimal', precision: 5, scale: 2, help: 'billable / target * 100.' },
    revenueAmount: { type: 'decimal', precision: 18, scale: 2 },
    costAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    submittedAt: { type: 'datetime' },
    managerApprovedAt: { type: 'datetime' },
    managerApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    rejectedAt: { type: 'datetime' },
    rejectedReason: { type: 'text' },
    remindersSent: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },
    aiAnomalyFlagsCount: { type: 'integer', default: 0 },
    aiCompletenessPercent: { type: 'decimal', precision: 5, scale: 2 },

    state: {
      type: 'enum',
      enumName: 'hr_timesheet_state_enum',
      enum: ['draft', 'in_progress', 'submitted', 'manager_approved', 'rejected', 'invoiced', 'locked', 'archived'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'periodStart'] },
    { columns: ['state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('timesheet:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} timesheet(s) submitted`, type: 'success' as const }
  }
  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'manager_approved', managerApprovedAt: new Date() })
      eventBus.emit('timesheet:approved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} timesheet(s) approved`, type: 'success' as const }
  }
}
