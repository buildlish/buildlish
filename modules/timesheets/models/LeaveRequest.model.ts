import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Leave Request — vacation/sick day request workflow.
 *   draft → submitted → approved → consumed (when dates arrive)
 *                    ↘ rejected | cancelled
 *
 * Approved leave automatically reduces capacity in the affected weeks and
 * stamps a "leave" line on the user's Timesheet.
 */
@Model({
  tableName: 'ts_leave_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveRequest extends BaseModel {
  static schema = {
    id:          { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name:        { type: 'string', length: 100, help: 'Auto-generated: "Ali — vacation 2026-06-10..14"' },

    userId:      { type: 'uuid', required: true,
                   reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    leaveTypeId: { type: 'uuid', required: true,
                   reference: { table: 'ts_leave_types', field: 'id', onDelete: 'RESTRICT' } },
    managerId:   { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Period ──
    startDate:   { type: 'date', required: true },
    endDate:     { type: 'date', required: true },
    startHalfDay:{ type: 'boolean', default: false },
    endHalfDay:  { type: 'boolean', default: false },
    totalDays:   { type: 'decimal', precision: 6, scale: 2, required: true },
    totalHours:  { type: 'decimal', precision: 8, scale: 2 },

    // ── Reason ──
    reason:        { type: 'text' },
    attachmentUrl: { type: 'url', length: 1000 },

    // ── State ──
    state: {
      type: 'enum',
      enumName: 'ts_leave_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'cancelled', 'consumed'],
      default: 'draft',
      required: true,
    },
    submittedAt:  { type: 'datetime' },
    approvedAt:   { type: 'datetime' },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    rejectedReason: { type: 'text' },

    // ── Backfill ──
    delegateUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
                      help: 'Who covers while you\'re away' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['userId', 'startDate'] },
    { columns: ['state', 'startDate'] },
    { columns: ['managerId', 'state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('ts:leave_submitted', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} leave request(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('ts:leave_approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} leave request(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'rejected' })
    return { effect: 'reload' as const, message: `${ids.length} leave request(s) rejected`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'cancelled' })
    return { effect: 'reload' as const, message: `${ids.length} leave request(s) cancelled`, type: 'warning' as const }
  }
}
