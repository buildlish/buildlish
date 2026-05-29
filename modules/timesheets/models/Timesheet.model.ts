import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Timesheet — weekly approval header for a user's time entries.
 *
 *   One user × one ISO week → one Timesheet.
 *
 * Aggregates hours across all their TimeEntry rows for the week. Manager
 * approval cascades to all child entries (state=approved) atomically.
 */
@Model({
  tableName: 'ts_timesheets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Timesheet extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:      { type: 'string', required: true, length: 100,
                 help: 'e.g. "Ali Hassan — 2026-W22"' },
    userId:    { type: 'uuid', required: true,
                 reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' } },
    managerId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Period ──
    periodKind: {
      type: 'enum',
      enumName: 'ts_timesheet_period_enum',
      enum: ['weekly', 'biweekly', 'monthly'],
      default: 'weekly',
      required: true,
    },
    periodStart: { type: 'date', required: true },
    periodEnd:   { type: 'date', required: true },
    isoWeek:     { type: 'integer', help: 'ISO 8601 week number (1-53)' },
    isoYear:     { type: 'integer' },

    // ── Aggregates ──
    totalHours:        { type: 'decimal', precision: 8, scale: 2, default: '0' },
    billableHours:     { type: 'decimal', precision: 8, scale: 2, default: '0' },
    nonBillableHours:  { type: 'decimal', precision: 8, scale: 2, default: '0' },
    overtimeHours:     { type: 'decimal', precision: 8, scale: 2, default: '0' },
    leaveHours:        { type: 'decimal', precision: 8, scale: 2, default: '0' },
    capacityHours:     { type: 'decimal', precision: 8, scale: 2, default: '40',
                         help: 'Expected hours for the period (after holidays/leave)' },
    utilizationPercent:{ type: 'decimal', precision: 5, scale: 2 },
    entryCount:        { type: 'integer', default: 0 },

    // ── State ──
    state: {
      type: 'enum',
      enumName: 'ts_timesheet_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'reopened', 'invoiced'],
      default: 'draft',
      required: true,
    },
    submittedAt:    { type: 'datetime' },
    approvedAt:     { type: 'datetime' },
    approvedById:   { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    rejectedReason: { type: 'text' },

    // ── Reminders ──
    reminderSentAt: { type: 'datetime' },
    reminderCount:  { type: 'integer', default: 0 },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['userId', 'periodStart'], unique: true },
    { columns: ['state', 'periodEnd'] },
    { columns: ['managerId', 'state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('ts:timesheet_submitted', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} timesheet(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('ts:timesheet_approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} timesheet(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'rejected' })
    return { effect: 'reload' as const, message: `${ids.length} timesheet(s) rejected`, type: 'warning' as const }
  }

  static async actionReopen(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'reopened' })
    return { effect: 'reload' as const, message: `${ids.length} timesheet(s) reopened for edits`, type: 'info' as const }
  }
}
