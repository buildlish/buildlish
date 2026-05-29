import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Attendance — one row per work session (check-in → check-out).
 *
 * A "day" may produce multiple rows when the employee checks out for
 * lunch and back in. The payroll engine aggregates by (employeeId, date).
 *
 * `source` lets you distinguish manual entries, biometric devices, mobile
 * GPS punches, and integrations (Slack /in slash command, badge swipe).
 */
@Model({
  tableName: 'hr_attendances',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Attendance extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' },
    },
    shiftId: { type: 'uuid', reference: { table: 'hr_shifts', field: 'id', onDelete: 'SET NULL' } },

    // The window
    checkInAt: { type: 'datetime', required: true },
    checkOutAt: { type: 'datetime' },                                      // null = still open
    workDate: { type: 'date', required: true },                            // calendar day this counts towards

    // Computed (refreshed on check-out)
    workedMinutes: { type: 'integer', default: 0 },
    breakMinutes: { type: 'integer', default: 0 },
    overtimeMinutes: { type: 'integer', default: 0 },
    lateMinutes: { type: 'integer', default: 0 },
    earlyDepartureMinutes: { type: 'integer', default: 0 },

    // Source of truth
    source: {
      type: 'enum',
      enumName: 'hr_attendance_source_enum',
      enum: ['manual', 'web', 'mobile', 'biometric', 'badge', 'kiosk', 'integration'],
      default: 'web',
    },
    deviceId: { type: 'string', length: 100 },

    // Geo (when source is mobile / kiosk)
    checkInLat: { type: 'decimal', precision: 10, scale: 7 },
    checkInLng: { type: 'decimal', precision: 10, scale: 7 },
    checkOutLat: { type: 'decimal', precision: 10, scale: 7 },
    checkOutLng: { type: 'decimal', precision: 10, scale: 7 },
    locationId: { type: 'string', length: 100 },                           // office id / site code

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'hr_attendance_state_enum',
      enum: ['draft', 'open', 'closed', 'approved', 'rejected'],
      default: 'open',
      required: true,
    },
    approverId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    rejectionReason: { type: 'string', length: 500 },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'workDate'] },
    { columns: ['employeeId', 'checkInAt'] },
    { columns: ['workDate'] },
    { columns: ['state'] },
  ]

  // ─── Actions ─────────────────────────────────────────────────────────

  static async actionCheckOut(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.checkOutAt) continue
      const worked = Math.max(0, Math.round((now.getTime() - new Date(a.checkInAt).getTime()) / 60000))
      await (this as any).update(id, { checkOutAt: now, workedMinutes: worked, state: 'closed' })
      eventBus.emit('attendance:closed', { id, ...a, checkOutAt: now, workedMinutes: worked })
    }
    return { effect: 'reload' as const, message: `${ids.length} session(s) closed`, type: 'success' as const }
  }

  static async actionApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'approved') continue
      await (this as any).update(id, { state: 'approved', approvedAt: now })
      eventBus.emit('attendance:approved', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} session(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('attendance:rejected', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} session(s) rejected`, type: 'warning' as const }
  }
}
