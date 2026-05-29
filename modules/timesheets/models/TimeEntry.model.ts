import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Time Entry — a single line of work performed.
 *
 *   One user × one task × one date × N hours.
 *
 * Lines roll up into a weekly Timesheet for approval. Once approved and
 * the project is billable, the engine generates invoice lines per
 * project/customer/period.
 */
@Model({
  tableName: 'ts_time_entries',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TimeEntry extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    userId:      { type: 'uuid', required: true,
                   reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' } },
    timesheetId: { type: 'uuid', reference: { table: 'ts_timesheets', field: 'id', onDelete: 'SET NULL' } },

    // ── What was worked on ──
    projectId:   { type: 'uuid', required: true,
                   reference: { table: 'projects', field: 'id', onDelete: 'RESTRICT' } },
    taskId:      { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },
    milestoneId: { type: 'uuid', reference: { table: 'project_milestones', field: 'id', onDelete: 'SET NULL' } },
    sprintId:    { type: 'uuid', reference: { table: 'project_sprints', field: 'id', onDelete: 'SET NULL' } },

    description: { type: 'string', length: 500, required: true },

    // ── When ──
    entryDate:  { type: 'date', required: true },
    startedAt:  { type: 'datetime' },
    endedAt:    { type: 'datetime' },

    // ── How much ──
    hours:    { type: 'decimal', precision: 6, scale: 2, required: true },
    minutes:  { type: 'integer', help: 'Optional alt input — converted to hours on save' },

    // ── Billing ──
    isBillable:    { type: 'boolean', default: true },
    hourlyRate:    { type: 'decimal', precision: 12, scale: 4 },
    billableAmount:{ type: 'decimal', precision: 18, scale: 4 },
    currencyId:    { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode:  { type: 'string', length: 3 },
    invoiceLineId: { type: 'uuid', reference: { table: 'acc_invoice_lines', field: 'id', onDelete: 'SET NULL' } },
    invoicedAt:    { type: 'datetime' },

    // ── Activity classification ──
    activityType: {
      type: 'enum',
      enumName: 'ts_activity_type_enum',
      enum: ['development', 'design', 'review', 'meeting', 'planning', 'support', 'research',
             'qa', 'documentation', 'admin', 'training', 'travel', 'other'],
      default: 'development',
    },

    // ── Approval ──
    state: {
      type: 'enum',
      enumName: 'ts_time_entry_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'invoiced', 'cancelled'],
      default: 'draft',
      required: true,
    },
    submittedAt: { type: 'datetime' },
    approvedAt:  { type: 'datetime' },
    approvedById:{ type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    rejectedReason: { type: 'text' },

    // ── Source ──
    source: {
      type: 'enum',
      enumName: 'ts_time_entry_source_enum',
      enum: ['manual', 'timer', 'calendar_import', 'mobile', 'agent', 'api'],
      default: 'manual',
    },
    timerId:     { type: 'uuid', reference: { table: 'ts_timers', field: 'id', onDelete: 'SET NULL' } },
    externalRef: { type: 'string', length: 200 },

    // ── AI ──
    aiClassified:    { type: 'boolean', default: false },
    aiConfidence:    { type: 'decimal', precision: 5, scale: 4 },
    aiSuggestedTaskId: { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },

    tags:    { type: 'jsonb' },
    notes:   { type: 'text' },
  }

  static indexes = [
    { columns: ['userId', 'entryDate'] },
    { columns: ['projectId', 'entryDate'] },
    { columns: ['taskId'] },
    { columns: ['timesheetId'] },
    { columns: ['state'] },
    { columns: ['invoiceLineId'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('ts:entry_submitted', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('ts:entry_approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'rejected' })
    return { effect: 'reload' as const, message: `${ids.length} entry/entries rejected`, type: 'warning' as const }
  }
}
