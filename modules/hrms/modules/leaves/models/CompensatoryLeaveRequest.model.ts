import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Compensatory leave request — earn leave back for overtime worked
 * (weekend support, public holiday duty, late-night release). On
 * approval, posts a credit ledger entry against the leave allocation.
 * Separate from `LeaveRequest` because the workflow is the inverse
 * (earning, not consuming) and the eligibility check is different
 * (must have an attendance record that demonstrates the OT hours).
 */
@Model({
  tableName: 'hr_compensatory_leave_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CompensatoryLeaveRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    leaveTypeId: { type: 'uuid', required: true, reference: { table: 'hr_leave_types', field: 'id', onDelete: 'CASCADE' } },
    leavePolicyAssignmentId: { type: 'uuid', reference: { table: 'hr_leave_policy_assignments', field: 'id', onDelete: 'SET NULL' } },

    workDate: { type: 'date', required: true },
    workReason: {
      type: 'enum',
      enumName: 'hr_comp_leave_work_reason_enum',
      enum: ['weekend_work', 'public_holiday_work', 'after_hours', 'on_call', 'project_critical_path', 'business_emergency', 'travel_loss_of_off_day', 'other'],
      default: 'weekend_work',
    },
    hoursWorked: { type: 'decimal', precision: 6, scale: 2 },
    creditedDays: { type: 'decimal', precision: 6, scale: 2, required: true },

    sourceAttendanceId: { type: 'uuid', reference: { table: 'hr_attendances', field: 'id', onDelete: 'SET NULL' } },
    sourceShiftId: { type: 'uuid', reference: { table: 'hr_shifts', field: 'id', onDelete: 'SET NULL' } },

    expiryDate: { type: 'date' },
    requestedAt: { type: 'datetime' },
    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    ledgerEntryId: { type: 'uuid', reference: { table: 'hr_leave_ledger_entries', field: 'id', onDelete: 'SET NULL' } },

    justification: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_comp_leave_state_enum',
      enum: ['draft', 'submitted', 'manager_approved', 'approved', 'credited', 'consumed', 'expired', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'workDate'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || !['submitted', 'manager_approved'].includes(r.state)) continue
      await (this as any).update(id, { state: 'approved', hrApprovedAt: new Date() })
      eventBus.emit('comp_leave:approved', { ...r, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} comp-off(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('comp_leave:rejected', { ...r, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} comp-off(s) rejected`, type: 'warning' as const }
  }
}
